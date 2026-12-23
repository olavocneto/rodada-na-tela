import { createClient } from "@supabase/supabase-js";
import type { CorrecaoManual, SituacaoPartida } from "../domain/types";
import type {
  ActiveCompetitionRule,
  ExistingFixtureSnapshot,
  SyncStoreAdapter,
} from "./run-sync";

export function createSupabaseSyncStore(): SyncStoreAdapter {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const secretKey = process.env.SUPABASE_SECRET_KEY;

  if (!url || !secretKey) {
    throw new Error(
      "NEXT_PUBLIC_SUPABASE_URL e SUPABASE_SECRET_KEY são obrigatórios para o sync."
    );
  }

  const supabase = createClient(url, secretKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  return {
    async getActiveCompetitionsByLeagueId() {
      const { data, error } = await supabase
        .from("competitions")
        .select("id, api_football_league_id")
        .eq("is_active", true)
        .not("api_football_league_id", "is", null);

      if (error) throw error;

      const map = new Map<number, ActiveCompetitionRule>();
      for (const row of data ?? []) {
        map.set(row.api_football_league_id as number, {
          id: row.id as string,
        });
      }
      return map;
    },

    async getExistingFixtureByApiId(apiFootballFixtureId) {
      const { data: fixture, error } = await supabase
        .from("fixtures")
        .select(
          "id, synced_kickoff_at, synced_status, effective_kickoff_at, effective_status, needs_review"
        )
        .eq("api_football_fixture_id", apiFootballFixtureId)
        .maybeSingle();

      if (error) throw error;
      if (!fixture) return null;

      const { data: corrections } = await supabase
        .from("manual_corrections")
        .select(
          "entity_type, entity_id, field_name, override_value, source, verified_at, verified_by, is_active"
        )
        .eq("entity_type", "fixture")
        .eq("entity_id", fixture.id)
        .eq("is_active", true);

      const activeOverrides: CorrecaoManual[] = (corrections ?? []).map((c) => ({
        entityType: c.entity_type as "fixture",
        entityId: c.entity_id as string,
        fieldName: c.field_name as CorrecaoManual["fieldName"],
        overrideValue: c.override_value as string,
        source: c.source as string,
        verifiedAt: c.verified_at as string,
        verifiedBy: c.verified_by as string,
        isActive: c.is_active as boolean,
      }));

      return {
        id: fixture.id as string,
        syncedKickoffAt: fixture.synced_kickoff_at as string,
        syncedStatus: fixture.synced_status as SituacaoPartida,
        effectiveKickoffAt: fixture.effective_kickoff_at as string,
        effectiveStatus: fixture.effective_status as SituacaoPartida,
        needsReview: Boolean(fixture.needs_review),
        activeOverrides,
      } satisfies ExistingFixtureSnapshot;
    },

    async upsertFixture(input) {
      async function upsertTeam(team: typeof input.homeTeam): Promise<string> {
        const { data, error } = await supabase
          .from("teams")
          .upsert(
            {
              api_football_team_id: team.apiFootballTeamId,
              slug: team.slug,
              name: team.name,
              short_name: team.shortName,
              logo_url: team.logoUrl,
              updated_at: input.lastSyncedAt,
            },
            { onConflict: "api_football_team_id" }
          )
          .select("id")
          .single();
        if (error) throw error;
        return data.id as string;
      }

      const [homeTeamId, awayTeamId] = await Promise.all([
        upsertTeam(input.homeTeam),
        upsertTeam(input.awayTeam),
      ]);

      const { data: season } = await supabase
        .from("seasons")
        .upsert(
          {
            competition_id: input.competitionId,
            year: input.seasonYear,
            is_current: true,
          },
          { onConflict: "competition_id,year" }
        )
        .select("id")
        .single();

      const { data: upserted, error: fixErr } = await supabase
        .from("fixtures")
        .upsert(
          {
            api_football_fixture_id: input.apiFootballFixtureId,
            competition_id: input.competitionId,
            season_id: season?.id ?? null,
            home_team_id: homeTeamId,
            away_team_id: awayTeamId,
            slug: input.slug,
            round_name: input.roundName,
            venue_name: input.venueName,
            synced_kickoff_at: input.syncedKickoffAt,
            synced_status: input.syncedStatus,
            effective_kickoff_at: input.effectiveKickoffAt,
            effective_status: input.effectiveStatus,
            home_score: input.homeScore,
            away_score: input.awayScore,
            needs_review: input.needsReview,
            last_synced_at: input.lastSyncedAt,
            updated_at: input.lastSyncedAt,
          },
          { onConflict: "api_football_fixture_id" }
        )
        .select("id")
        .single();

      if (fixErr) throw fixErr;
      return { fixtureId: upserted.id as string };
    },

    async recordChangeEvents(fixtureId, events) {
      if (events.length === 0) return;
      await supabase.from("fixture_change_events").upsert(
        events.map((ev) => ({
          fixture_id: fixtureId,
          event_type: ev.eventType,
          event_fingerprint: ev.eventFingerprint,
          payload: ev.payload,
        })),
        { onConflict: "fixture_id,event_type,event_fingerprint" }
      );
    },

    async startSyncRun(jobName) {
      const { data, error } = await supabase
        .from("sync_runs")
        .insert({ job_name: jobName, status: "running" })
        .select("id")
        .single();
      if (error) throw error;
      return data.id as string;
    },

    async finishSyncRun(runId, result) {
      await supabase
        .from("sync_runs")
        .update({
          status: result.status,
          requests_used: result.requestsUsed,
          fixtures_upserted: result.fixturesUpserted,
          changes_detected: result.changesDetected,
          error_message: result.errorMessage ?? null,
          finished_at: new Date().toISOString(),
        })
        .eq("id", runId);
    },

    async getLatestPayloadSnapshot(dateKey, maxAgeMinutes = 30) {
      const { data, error } = await supabase
        .from("sync_payload_snapshots")
        .select("payload, fetched_at")
        .eq("date_key", dateKey)
        .order("fetched_at", { ascending: false })
        .limit(1)
        .maybeSingle();
      if (error || !data) return null;
      const fetchedAtMs = new Date(data.fetched_at as string).getTime();
      if (
        !Number.isFinite(fetchedAtMs) ||
        Date.now() - fetchedAtMs > maxAgeMinutes * 60_000
      ) {
        return null;
      }
      return data.payload as unknown as import("./api-football").ApiFootballRawFixture[];
    },

    async savePayloadSnapshot({ dateKey, requestUrl, payload }) {
      const { error } = await supabase
        .from("sync_payload_snapshots")
        .insert({
          date_key: dateKey,
          request_url: requestUrl,
          payload,
          fetched_at: new Date().toISOString(),
        });
      if (error) {
        console.warn("Failed to save sync payload snapshot:", error.message);
      }
    },
  };
}
