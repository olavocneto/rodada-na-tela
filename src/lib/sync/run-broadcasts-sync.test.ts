import { describe, expect, it } from "vitest";
import {
  runBroadcastsSync,
  type BroadcastCandidateFixture,
  type BroadcastSyncStoreAdapter,
} from "./run-broadcasts-sync";
import type { GeminiFixtureBroadcastResult } from "./gemini-broadcasts";

function makeCandidate(
  overrides: Partial<BroadcastCandidateFixture> & { fixtureId: string }
): BroadcastCandidateFixture {
  return {
    competitionId: "comp-1",
    competitionName: "Brasileirão Série A",
    homeTeamName: "Flamengo",
    awayTeamName: "Palmeiras",
    effectiveKickoffAt: "2026-12-05T19:00:00.000Z", // 2026-12-05 16:00 BRT
    broadcasts: [],
    ...overrides,
  };
}

describe("runBroadcastsSync orchestrator", () => {
  it("groups eligible fixtures by competition and Brasília date in chunks of maxBatchSize, skipping manual overrides, confirmed, and same-day checked fixtures", async () => {
    const now = new Date("2026-12-05T12:00:00.000Z"); // 2026-12-05 09:00 BRT
    const batchesSent: string[][] = [];
    const savedResults: Array<{
      fixtureId: string;
      outcome: string;
      needsReview: boolean;
    }> = [];
    const syncRuns: Array<{ status: string; requestsUsed: number; fixturesUpserted: number }> = [];

    const candidates: BroadcastCandidateFixture[] = [
      // Eligible 1: comp-1, 2026-12-05, never checked
      makeCandidate({ fixtureId: "f-1" }),
      // Eligible 2: comp-1, 2026-12-05, unconfirmed checked yesterday (2026-12-04 BRT)
      makeCandidate({
        fixtureId: "f-2",
        broadcasts: [
          {
            id: "b-2",
            status: "unconfirmed",
            isManualOverride: false,
            lastCheckedAt: "2026-12-04T15:00:00.000Z",
          },
        ],
      }),
      // Eligible 3: comp-1, 2026-12-05, triggers chunk split when maxBatchSize = 2
      makeCandidate({ fixtureId: "f-3" }),
      // Eligible 4: comp-2, 2026-12-05, separate competition group
      makeCandidate({
        fixtureId: "f-4",
        competitionId: "comp-2",
        competitionName: "Premier League",
      }),
      // Skip: manual override
      makeCandidate({
        fixtureId: "f-manual",
        broadcasts: [
          {
            id: "b-m",
            status: "unconfirmed",
            isManualOverride: true,
            lastCheckedAt: null,
          },
        ],
      }),
      // Skip: already confirmed
      makeCandidate({
        fixtureId: "f-confirmed",
        broadcasts: [
          {
            id: "b-c",
            status: "confirmed",
            isManualOverride: false,
            lastCheckedAt: "2026-12-04T12:00:00.000Z",
          },
        ],
      }),
      // Skip: unconfirmed already checked today (2026-12-05 BRT)
      makeCandidate({
        fixtureId: "f-checked-today",
        broadcasts: [
          {
            id: "b-t",
            status: "unconfirmed",
            isManualOverride: false,
            lastCheckedAt: "2026-12-05T09:00:00.000Z", // 06:00 BRT
          },
        ],
      }),
    ];

    const store: BroadcastSyncStoreAdapter = {
      getCandidateFixtures: async () => candidates,
      saveGroundedBroadcastResult: async (input) => {
        savedResults.push({
          fixtureId: input.fixtureId,
          outcome: input.result.outcome,
          needsReview: input.needsReview,
        });
      },
      startSyncRun: async () => "run-b-1",
      finishSyncRun: async (_id, res) => {
        syncRuns.push({
          status: res.status,
          requestsUsed: res.requestsUsed,
          fixturesUpserted: res.fixturesUpserted,
        });
      },
    };

    const result = await runBroadcastsSync({
      now,
      daysAhead: 7,
      maxBatchSize: 2,
      store,
      searchBatch: async (batch): Promise<GeminiFixtureBroadcastResult[]> => {
        batchesSent.push(batch.map((b) => b.fixtureId));
        return batch.map((b) => {
          if (b.fixtureId === "f-1") {
            return {
              fixtureId: b.fixtureId,
              outcome: "confirmed",
              confidence: "high",
              channels: [{ platform: "tv_aberta", channelName: "Globo" }],
              sourceUrls: [{ title: "ge", url: "https://ge.globo.com" }],
            };
          }
          if (b.fixtureId === "f-2") {
            return {
              fixtureId: b.fixtureId,
              outcome: "confirmed",
              confidence: "medium",
              channels: [{ platform: "youtube", channelName: "CazéTV" }],
              sourceUrls: [],
            };
          }
          if (b.fixtureId === "f-3") {
            return {
              fixtureId: b.fixtureId,
              outcome: "no_brazil_broadcast",
              confidence: "high",
              channels: [],
              sourceUrls: [{ title: "ge", url: "https://ge.globo.com" }],
            };
          }
          return {
            fixtureId: b.fixtureId,
            outcome: "unconfirmed",
            confidence: "low",
            channels: [],
            sourceUrls: [],
          };
        });
      },
    });

    expect(result.status).toBe("succeeded");
    expect(result.requestsUsed).toBe(3); // [f-1, f-2], [f-3], [f-4]
    expect(batchesSent).toEqual([["f-1", "f-2"], ["f-3"], ["f-4"]]);
    expect(savedResults).toEqual([
      { fixtureId: "f-1", outcome: "confirmed", needsReview: false },
      { fixtureId: "f-2", outcome: "confirmed", needsReview: true },
      { fixtureId: "f-3", outcome: "no_brazil_broadcast", needsReview: false },
      { fixtureId: "f-4", outcome: "unconfirmed", needsReview: false },
    ]);
    expect(syncRuns[0]).toEqual({
      status: "succeeded",
      requestsUsed: 3,
      fixturesUpserted: 4,
    });
  });

  it("records failed sync_run when all Gemini batch calls fail", async () => {
    const syncRuns: Array<{ status: string; errorMessage?: string }> = [];
    const store: BroadcastSyncStoreAdapter = {
      getCandidateFixtures: async () => [makeCandidate({ fixtureId: "f-1" })],
      saveGroundedBroadcastResult: async () => {},
      startSyncRun: async () => "run-b-err",
      finishSyncRun: async (_id, res) => {
        syncRuns.push({ status: res.status, errorMessage: res.errorMessage });
      },
    };

    const result = await runBroadcastsSync({
      now: new Date("2026-12-05T12:00:00.000Z"),
      store,
      searchBatch: async () => {
        throw new Error("Gemini 429 Quota Exceeded");
      },
    });

    expect(result.status).toBe("failed");
    expect(result.errorMessage).toContain("429");
    expect(syncRuns[0].status).toBe("failed");
  });
});
