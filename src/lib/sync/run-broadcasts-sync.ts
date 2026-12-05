import {
  addDaysToBrasiliaDateKey,
  formatBrasiliaTime,
  getBrasiliaDateKey,
  getBrasiliaDayUtcBounds,
} from "../domain/schedule";
import type { EstadoTransmissao } from "../domain/types";
import type {
  GeminiBatchFixture,
  GeminiFixtureBroadcastResult,
  GeminiRawSnapshot,
} from "./gemini-broadcasts";

export interface BroadcastCandidateFixture {
  fixtureId: string;
  competitionId: string;
  competitionName: string;
  homeTeamName: string;
  awayTeamName: string;
  effectiveKickoffAt: string;
  broadcasts: Array<{
    id: string;
    status: EstadoTransmissao;
    isManualOverride: boolean;
    lastCheckedAt: string | null;
  }>;
}

export interface BroadcastSyncStoreAdapter {
  getCandidateFixtures: (params: {
    startUtc: string;
    endUtc: string;
    fixtureId?: string;
  }) => Promise<BroadcastCandidateFixture[]>;
  saveGroundedBroadcastResult: (input: {
    fixtureId: string;
    result: GeminiFixtureBroadcastResult;
    checkedAtIso: string;
    needsReview: boolean;
  }) => Promise<void>;
  startSyncRun: (jobName: string) => Promise<string>;
  finishSyncRun: (
    runId: string,
    result: {
      status: "succeeded" | "failed";
      requestsUsed: number;
      fixturesUpserted: number;
      changesDetected: number;
      errorMessage?: string;
    }
  ) => Promise<void>;
  saveGeminiSnapshot?: (
    snapshot: GeminiRawSnapshot & { syncRunId: string }
  ) => Promise<void>;
}

function isFixtureEligible(
  fixture: BroadcastCandidateFixture,
  todayDateKeyBrt: string,
  force: boolean
): boolean {
  if (fixture.broadcasts.some((b) => b.isManualOverride)) {
    return false;
  }

  if (force) return true;

  const alreadyResolved = fixture.broadcasts.some(
    (b) => b.status === "confirmed" || b.status === "not_on_supported_platforms"
  );
  if (alreadyResolved) return false;

  const checkedToday = fixture.broadcasts.some(
    (b) =>
      b.lastCheckedAt !== null &&
      getBrasiliaDateKey(new Date(b.lastCheckedAt)) === todayDateKeyBrt
  );
  return !checkedToday;
}

function groupAndChunkFixtures(
  fixtures: BroadcastCandidateFixture[],
  maxBatchSize: number
): GeminiBatchFixture[][] {
  const groups = new Map<string, GeminiBatchFixture[]>();

  for (const f of fixtures) {
    const kickoffDateBrt = getBrasiliaDateKey(new Date(f.effectiveKickoffAt));
    const groupKey = `${f.competitionId}::${kickoffDateBrt}`;
    const list = groups.get(groupKey) ?? [];
    list.push({
      fixtureId: f.fixtureId,
      homeTeamName: f.homeTeamName,
      awayTeamName: f.awayTeamName,
      competitionName: f.competitionName,
      kickoffAtUtc: f.effectiveKickoffAt,
      kickoffDateBrt,
      kickoffTimeBrt: formatBrasiliaTime(f.effectiveKickoffAt),
    });
    groups.set(groupKey, list);
  }

  const batches: GeminiBatchFixture[][] = [];
  for (const group of groups.values()) {
    for (let i = 0; i < group.length; i += maxBatchSize) {
      batches.push(group.slice(i, i + maxBatchSize));
    }
  }
  return batches;
}

/**
 * Orchestrates Gemini Grounding with Google Search broadcast discovery
 * for upcoming scheduled fixtures grouped by competition and Brasília date.
 */
export async function runBroadcastsSync(params: {
  now?: Date;
  daysAhead?: number;
  maxBatchSize?: number;
  fixtureId?: string;
  force?: boolean;
  jobName?: string;
  searchBatch: (
    batch: GeminiBatchFixture[],
    context?: {
      onSnapshot?: (snapshot: GeminiRawSnapshot) => Promise<void> | void;
    }
  ) => Promise<GeminiFixtureBroadcastResult[]>;
  store: BroadcastSyncStoreAdapter;
}) {
  const now = params.now ?? new Date();
  const daysAhead = params.daysAhead ?? 7;
  const maxBatchSize = params.maxBatchSize ?? 6;
  const force = params.force ?? Boolean(params.fixtureId);
  const jobName = params.jobName ?? "sync-broadcasts";
  const checkedAtIso = now.toISOString();
  const todayDateKeyBrt = getBrasiliaDateKey(now);

  const runId = await params.store.startSyncRun(jobName);
  let requestsUsed = 0;
  let fixturesUpdated = 0;
  const batchErrors: string[] = [];

  try {
    const endDateKey = addDaysToBrasiliaDateKey(todayDateKeyBrt, daysAhead);
    const { startUtc } = getBrasiliaDayUtcBounds(todayDateKeyBrt);
    const { endUtc } = getBrasiliaDayUtcBounds(endDateKey);

    const candidates = await params.store.getCandidateFixtures({
      startUtc,
      endUtc,
      fixtureId: params.fixtureId,
    });

    const eligible = candidates.filter((c) =>
      isFixtureEligible(c, todayDateKeyBrt, force)
    );
    const batches = groupAndChunkFixtures(eligible, maxBatchSize);

    for (const batch of batches) {
      requestsUsed += 1;
      try {
        const results = await params.searchBatch(batch, {
          onSnapshot: params.store.saveGeminiSnapshot
            ? (snapshot) =>
                params.store.saveGeminiSnapshot!({
                  syncRunId: runId,
                  ...snapshot,
                })
            : undefined,
        });
        for (const result of results) {
          const needsReview =
            (result.outcome === "confirmed" ||
              result.outcome === "no_brazil_broadcast") &&
            result.confidence !== "high";

          await params.store.saveGroundedBroadcastResult({
            fixtureId: result.fixtureId,
            result,
            checkedAtIso,
            needsReview,
          });
          fixturesUpdated += 1;
        }
      } catch (err) {
        batchErrors.push(
          err instanceof Error ? err.message : "Erro desconhecido no lote Gemini"
        );
      }
    }

    if (batches.length > 0 && batchErrors.length === batches.length) {
      const errorMessage = batchErrors.join("; ");
      await params.store.finishSyncRun(runId, {
        status: "failed",
        requestsUsed,
        fixturesUpserted: fixturesUpdated,
        changesDetected: 0,
        errorMessage,
      });
      return {
        status: "failed" as const,
        requestsUsed,
        fixturesUpdated,
        errorMessage,
      };
    }

    const partialError =
      batchErrors.length > 0 ? batchErrors.join("; ") : undefined;
    await params.store.finishSyncRun(runId, {
      status: "succeeded",
      requestsUsed,
      fixturesUpserted: fixturesUpdated,
      changesDetected: 0,
      errorMessage: partialError,
    });

    return {
      status: "succeeded" as const,
      requestsUsed,
      fixturesUpdated,
      ...(partialError ? { errorMessage: partialError } : {}),
    };
  } catch (err) {
    const errorMessage =
      err instanceof Error ? err.message : "Erro desconhecido no sync-broadcasts";
    await params.store.finishSyncRun(runId, {
      status: "failed",
      requestsUsed,
      fixturesUpserted: fixturesUpdated,
      changesDetected: 0,
      errorMessage,
    });

    return {
      status: "failed" as const,
      requestsUsed,
      fixturesUpdated,
      errorMessage,
    };
  }
}
