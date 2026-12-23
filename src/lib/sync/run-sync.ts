import {
  isMatchFinished,
  resolveFixtureWithOverrides,
} from "../domain/schedule";
import type { CorrecaoManual, SituacaoPartida } from "../domain/types";
import {
  buildBatchDateWindow,
  detectFixtureChanges,
  normalizeApiFootballFixture,
  type ApiFootballRawFixture,
  type FixtureChangeEvent,
  type NormalizedFixture,
} from "./api-football";

export interface ActiveCompetitionRule {
  id: string;
}

export interface ExistingFixtureSnapshot {
  id: string;
  syncedKickoffAt: string;
  syncedStatus: SituacaoPartida;
  effectiveKickoffAt: string;
  effectiveStatus: SituacaoPartida;
  needsReview: boolean;
  activeOverrides: CorrecaoManual[];
}

export interface SyncStoreAdapter {
  getActiveCompetitionsByLeagueId: () => Promise<
    Map<number, ActiveCompetitionRule>
  >;
  getExistingFixtureByApiId: (
    apiFootballFixtureId: number
  ) => Promise<ExistingFixtureSnapshot | null>;
  upsertFixture: (
    input: NormalizedFixture & {
      competitionId: string;
      effectiveKickoffAt: string;
      effectiveStatus: SituacaoPartida;
      needsReview: boolean;
      lastSyncedAt: string;
    }
  ) => Promise<{ fixtureId: string }>;
  recordChangeEvents: (
    fixtureId: string,
    events: FixtureChangeEvent[]
  ) => Promise<void>;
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
  getLatestPayloadSnapshot?: (
    dateKey: string,
    maxAgeMinutes?: number
  ) => Promise<ApiFootballRawFixture[] | null>;
  savePayloadSnapshot?: (params: {
    dateKey: string;
    requestUrl: string;
    payload: ApiFootballRawFixture[];
  }) => Promise<void>;
}

export function createCachedFixturesFetcher(params: {
  fetchFromApi: (dateKey: string) => Promise<ApiFootballRawFixture[]>;
  store: Pick<
    SyncStoreAdapter,
    "getLatestPayloadSnapshot" | "savePayloadSnapshot"
  >;
  useCache?: boolean;
}) {
  return async (dateKey: string): Promise<ApiFootballRawFixture[]> => {
    if (params.useCache && params.store.getLatestPayloadSnapshot) {
      const cached = await params.store.getLatestPayloadSnapshot(dateKey);
      if (cached) return cached;
    }

    const fixtures = await params.fetchFromApi(dateKey);

    if (params.store.savePayloadSnapshot) {
      await params.store.savePayloadSnapshot({
        dateKey,
        requestUrl: `https://v3.football.api-sports.io/fixtures?date=${dateKey}&timezone=America/Sao_Paulo`,
        payload: fixtures,
      });
    }

    return fixtures;
  };
}

export async function runFixturesSync(params: {
  now?: Date;
  daysAhead?: number;
  jobName?: string;
  fetchFixturesByDate: (dateKey: string) => Promise<ApiFootballRawFixture[]>;
  store: SyncStoreAdapter;
}) {
  const now = params.now ?? new Date();
  const daysAhead = params.daysAhead ?? 7;
  const jobName = params.jobName ?? "sync-fixtures";
  const runId = await params.store.startSyncRun(jobName);

  let requestsUsed = 0;
  let fixturesUpserted = 0;
  let changesDetected = 0;

  try {
    const activeCompetitions =
      await params.store.getActiveCompetitionsByLeagueId();
    const dates = buildBatchDateWindow(now, daysAhead);

    for (const dateKey of dates) {
      let rawFixtures: ApiFootballRawFixture[];
      try {
        rawFixtures = await params.fetchFixturesByDate(dateKey);
        requestsUsed += 1;
      } catch (fetchErr) {
        const msg =
          fetchErr instanceof Error ? fetchErr.message : String(fetchErr);
        if (
          requestsUsed > 0 &&
          msg.includes("Free plans do not have access to this date")
        ) {
          break;
        }
        throw fetchErr;
      }

      for (const raw of rawFixtures) {
        const rule = activeCompetitions.get(raw.league.id);
        if (!rule) continue;

        const normalized = normalizeApiFootballFixture(raw);
        const existing = await params.store.getExistingFixtureByApiId(
          normalized.apiFootballFixtureId
        );

        const resolved = existing
          ? resolveFixtureWithOverrides({
              previousSyncedKickoffAt: existing.syncedKickoffAt,
              previousSyncedStatus: existing.syncedStatus,
              incomingSyncedKickoffAt: normalized.syncedKickoffAt,
              incomingSyncedStatus: normalized.syncedStatus,
              activeOverrides: existing.activeOverrides,
            })
          : {
              effectiveKickoffAt: normalized.syncedKickoffAt,
              effectiveStatus: normalized.syncedStatus,
              needsReview: false,
            };

        const isFinished = isMatchFinished(
          {
            effectiveStatus: resolved.effectiveStatus,
            effectiveKickoffAt: resolved.effectiveKickoffAt,
          },
          now
        );

        const { fixtureId } = await params.store.upsertFixture({
          ...normalized,
          competitionId: rule.id,
          effectiveKickoffAt: resolved.effectiveKickoffAt,
          effectiveStatus: resolved.effectiveStatus,
          needsReview: isFinished
            ? false
            : Boolean(existing?.needsReview) || resolved.needsReview,
          lastSyncedAt: now.toISOString(),
        });
        fixturesUpserted += 1;

        if (existing) {
          const events = detectFixtureChanges({
            previousEffectiveKickoffAt: existing.effectiveKickoffAt,
            previousEffectiveStatus: existing.effectiveStatus,
            nextEffectiveKickoffAt: resolved.effectiveKickoffAt,
            nextEffectiveStatus: resolved.effectiveStatus,
          });
          if (events.length > 0) {
            await params.store.recordChangeEvents(fixtureId, events);
            changesDetected += events.length;
          }
        }
      }
    }

    await params.store.finishSyncRun(runId, {
      status: "succeeded",
      requestsUsed,
      fixturesUpserted,
      changesDetected,
    });

    return {
      status: "succeeded" as const,
      requestsUsed,
      fixturesUpserted,
      changesDetected,
    };
  } catch (err) {
    const errorMessage =
      err instanceof Error ? err.message : "Erro desconhecido no sync";
    await params.store.finishSyncRun(runId, {
      status: "failed",
      requestsUsed,
      fixturesUpserted,
      changesDetected,
      errorMessage,
    });

    return {
      status: "failed" as const,
      requestsUsed,
      fixturesUpserted,
      changesDetected,
      errorMessage,
    };
  }
}
