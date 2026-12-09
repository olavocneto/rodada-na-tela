import { describe, expect, it } from "vitest";
import {
  buildBatchDateWindow,
  detectFixtureChanges,
  mapApiFootballStatus,
  normalizeApiFootballFixture,
  type ApiFootballRawFixture,
} from "./api-football";
import { runFixturesSync, type SyncStoreAdapter } from "./run-sync";

function makeRawFixture(
  overrides: Partial<ApiFootballRawFixture> = {}
): ApiFootballRawFixture {
  return {
    fixture: {
      id: 123456,
      date: "2026-12-04T19:00:00-03:00",
      status: { short: "NS" },
      venue: { name: "Maracanã" },
      ...(overrides.fixture ?? {}),
    },
    league: {
      id: 71,
      season: 2026,
      round: "Rodada 37",
      ...(overrides.league ?? {}),
    },
    teams: {
      home: { id: 127, name: "Flamengo", logo: null },
      away: { id: 121, name: "Palmeiras", logo: null },
      ...(overrides.teams ?? {}),
    },
    goals: {
      home: null,
      away: null,
      ...(overrides.goals ?? {}),
    },
  };
}

describe("API-Football normalization & batch window (#5)", () => {
  it("builds a conservative 7-day Brasília date window (7 batch requests)", () => {
    const friday = new Date("2026-12-04T09:00:00.000Z"); // 06:00 BRT
    const dates = buildBatchDateWindow(friday, 7);
    expect(dates).toHaveLength(7);
    expect(dates[0]).toBe("2026-12-04");
    expect(dates[6]).toBe("2026-12-10");
  });

  it("maps API-Football status codes and normalizes UTC kickoff + slug", () => {
    expect(mapApiFootballStatus("NS")).toBe("scheduled");
    expect(mapApiFootballStatus("1H")).toBe("live");
    expect(mapApiFootballStatus("FT")).toBe("finished");
    expect(mapApiFootballStatus("PST")).toBe("postponed");
    expect(mapApiFootballStatus("CANC")).toBe("cancelled");

    const normalized = normalizeApiFootballFixture(makeRawFixture());
    expect(normalized.apiFootballFixtureId).toBe(123456);
    expect(normalized.syncedKickoffAt).toBe("2026-12-04T22:00:00.000Z");
    expect(normalized.syncedStatus).toBe("scheduled");
    expect(normalized.slug).toBe("flamengo-x-palmeiras-2026-12-04-123456");
  });

  it("treats equivalent +00:00 and .000Z timestamps as identical", () => {
    const events = detectFixtureChanges({
      previousEffectiveKickoffAt: "2026-12-04T22:00:00+00:00",
      previousEffectiveStatus: "scheduled",
      nextEffectiveKickoffAt: "2026-12-04T22:00:00.000Z",
      nextEffectiveStatus: "scheduled",
    });
    expect(events).toEqual([]);
  });

  it("detects kickoff changes, postponements, and cancellations with deterministic fingerprints", () => {
    const kickoffChange = detectFixtureChanges({
      previousEffectiveKickoffAt: "2026-12-04T22:00:00.000Z",
      previousEffectiveStatus: "scheduled",
      nextEffectiveKickoffAt: "2026-12-04T23:00:00.000Z",
      nextEffectiveStatus: "scheduled",
    });
    expect(kickoffChange).toHaveLength(1);
    expect(kickoffChange[0].eventType).toBe("kickoff_changed");

    const postponed = detectFixtureChanges({
      previousEffectiveKickoffAt: "2026-12-04T22:00:00.000Z",
      previousEffectiveStatus: "scheduled",
      nextEffectiveKickoffAt: "2026-12-04T22:00:00.000Z",
      nextEffectiveStatus: "postponed",
    });
    expect(postponed.map((c) => c.eventType)).toEqual(["postponed"]);

    const cancelled = detectFixtureChanges({
      previousEffectiveKickoffAt: "2026-12-04T22:00:00.000Z",
      previousEffectiveStatus: "scheduled",
      nextEffectiveKickoffAt: "2026-12-04T22:00:00.000Z",
      nextEffectiveStatus: "cancelled",
    });
    expect(cancelled.map((c) => c.eventType)).toEqual(["cancelled"]);
  });
});

describe("runFixturesSync orchestrator (#5)", () => {
  it("upserts active competition fixtures, preserves manual overrides, flags needsReview, and records changes", async () => {
    const syncRuns: Array<{ status: string; requestsUsed: number }> = [];
    const changeEvents: Array<{ fixtureId: string; eventType: string }> = [];
    const upserted: Array<{
      apiFootballFixtureId: number;
      effectiveKickoffAt: string;
      needsReview: boolean;
    }> = [];

    const store: SyncStoreAdapter = {
      getActiveCompetitionsByLeagueId: async () =>
        new Map([
          [
            71,
            {
              id: "comp-brasileirao-a",
            },
          ],
        ]),
      getExistingFixtureByApiId: async (apiId) =>
        apiId === 123456
          ? {
              id: "fix-1",
              syncedKickoffAt: "2026-12-04T22:00:00.000Z",
              syncedStatus: "scheduled",
              effectiveKickoffAt: "2026-12-04T22:30:00.000Z",
              effectiveStatus: "scheduled",
              needsReview: false,
              activeOverrides: [
                {
                  entityType: "fixture",
                  entityId: "fix-1",
                  fieldName: "kickoff_at",
                  overrideValue: "2026-12-04T22:30:00.000Z",
                  source: "CBF",
                  verifiedAt: "2026-12-03T10:00:00.000Z",
                  verifiedBy: "admin-1",
                  isActive: true,
                },
              ],
            }
          : null,
      upsertFixture: async (input) => {
        upserted.push({
          apiFootballFixtureId: input.apiFootballFixtureId,
          effectiveKickoffAt: input.effectiveKickoffAt,
          needsReview: input.needsReview,
        });
        return { fixtureId: "fix-1" };
      },
      recordChangeEvents: async (fixtureId, events) => {
        for (const ev of events) {
          changeEvents.push({ fixtureId, eventType: ev.eventType });
        }
      },
      startSyncRun: async () => "run-1",
      finishSyncRun: async (_runId, result) => {
        syncRuns.push({
          status: result.status,
          requestsUsed: result.requestsUsed,
        });
      },
    };

    const result = await runFixturesSync({
      now: new Date("2026-12-04T09:00:00.000Z"),
      daysAhead: 1,
      fetchFixturesByDate: async () => [
        // Active league 71, upstream kickoff drifted from 22:00Z to 23:00Z
        makeRawFixture({
          fixture: {
            id: 123456,
            date: "2026-12-04T20:00:00-03:00",
            status: { short: "PST" },
          },
        }),
        // Inactive league 9999 -> ignored
        makeRawFixture({
          fixture: { id: 999999, date: "2026-12-04T20:00:00-03:00", status: { short: "NS" } },
          league: { id: 9999, season: 2026, round: "R1" },
        }),
      ],
      store,
    });

    expect(result.status).toBe("succeeded");
    expect(result.requestsUsed).toBe(1);
    expect(result.fixturesUpserted).toBe(1);
    // Manual kickoff override (22:30Z) is preserved, while upstream drift sets needsReview = true
    expect(upserted[0]).toEqual({
      apiFootballFixtureId: 123456,
      effectiveKickoffAt: "2026-12-04T22:30:00.000Z",
      needsReview: true,
    });
    expect(changeEvents).toEqual([
      { fixtureId: "fix-1", eventType: "postponed" },
    ]);
    expect(syncRuns[0]).toEqual({ status: "succeeded", requestsUsed: 1 });
  });

  it("records failed sync_run gracefully when API-Football is unavailable", async () => {
    const syncRuns: Array<{ status: string; errorMessage?: string }> = [];
    const store: SyncStoreAdapter = {
      getActiveCompetitionsByLeagueId: async () => new Map(),
      getExistingFixtureByApiId: async () => null,
      upsertFixture: async () => ({ fixtureId: "none" }),
      recordChangeEvents: async () => {},
      startSyncRun: async () => "run-err",
      finishSyncRun: async (_id, res) => {
        syncRuns.push({ status: res.status, errorMessage: res.errorMessage });
      },
    };

    const result = await runFixturesSync({
      now: new Date("2026-12-04T09:00:00.000Z"),
      daysAhead: 2,
      fetchFixturesByDate: async () => {
        throw new Error("API-Football 503 Service Unavailable");
      },
      store,
    });

    expect(result.status).toBe("failed");
    expect(result.errorMessage).toContain("503");
    expect(syncRuns[0].status).toBe("failed");
  });

  it("stops gracefully and succeeds when API-Football Free plan blocks future dates after syncing available days", async () => {
    const syncRuns: Array<{ status: string; requestsUsed: number }> = [];
    const store: SyncStoreAdapter = {
      getActiveCompetitionsByLeagueId: async () =>
        new Map([[71, { id: "comp-brasileirao-a" }]]),
      getExistingFixtureByApiId: async () => null,
      upsertFixture: async () => ({ fixtureId: "fix-1" }),
      recordChangeEvents: async () => {},
      startSyncRun: async () => "run-free",
      finishSyncRun: async (_id, res) => {
        syncRuns.push({ status: res.status, requestsUsed: res.requestsUsed });
      },
    };

    const result = await runFixturesSync({
      now: new Date("2026-12-05T12:00:00.000Z"),
      daysAhead: 7,
      fetchFixturesByDate: async (dateKey) => {
        if (dateKey === "2026-12-05" || dateKey === "2026-12-06") {
          return [makeRawFixture()];
        }
        throw new Error(
          'API-Football error: {"plan":"Free plans do not have access to this date, try from 2026-12-04 to 2026-12-06."}'
        );
      },
      store,
    });

    expect(result.status).toBe("succeeded");
    expect(result.fixturesUpserted).toBe(2);
    expect(syncRuns[0].status).toBe("succeeded");
  });

  it("clears needsReview when an already-finished fixture is synced", async () => {
    const upserted: Array<{ needsReview: boolean }> = [];
    const store: SyncStoreAdapter = {
      getActiveCompetitionsByLeagueId: async () =>
        new Map([[71, { id: "comp-brasileirao-a" }]]),
      getExistingFixtureByApiId: async () => ({
        id: "fix-1",
        syncedKickoffAt: "2026-12-04T22:00:00.000Z",
        syncedStatus: "scheduled",
        effectiveKickoffAt: "2026-12-04T22:30:00.000Z",
        effectiveStatus: "scheduled",
        needsReview: true,
        activeOverrides: [],
      }),
      upsertFixture: async (input) => {
        upserted.push({ needsReview: input.needsReview });
        return { fixtureId: "fix-1" };
      },
      recordChangeEvents: async () => {},
      startSyncRun: async () => "run-1",
      finishSyncRun: async () => {},
    };

    await runFixturesSync({
      now: new Date("2026-12-05T02:00:00.000Z"),
      daysAhead: 1,
      fetchFixturesByDate: async () => [
        makeRawFixture({
          fixture: {
            id: 123456,
            date: "2026-12-04T19:00:00-03:00",
            status: { short: "FT" },
          },
        }),
      ],
      store,
    });

    expect(upserted[0].needsReview).toBe(false);
  });
});
