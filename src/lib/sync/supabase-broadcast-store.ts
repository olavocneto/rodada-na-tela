import { createClient } from "@supabase/supabase-js";
import type { EstadoTransmissao } from "../domain/types";
import { searchBroadcastsWithGemini } from "./gemini-broadcasts";
import {
  runBroadcastsSync,
  type BroadcastCandidateFixture,
  type BroadcastSyncStoreAdapter,
} from "./run-broadcasts-sync";

interface RawCandidateRow {
  id: string;
  competition_id: string;
  effective_kickoff_at: string;
  competition: { name: string };
  home_team: { name: string };
  away_team: { name: string };
  broadcasts: Array<{
    id: string;
    status: EstadoTransmissao;
    is_manual_override: boolean;
    last_checked_at: string | null;
  }>;
}

export function createSupabaseBroadcastSyncStore(): BroadcastSyncStoreAdapter {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const secretKey = process.env.SUPABASE_SECRET_KEY;

  if (!url || !secretKey) {
    throw new Error(
      "NEXT_PUBLIC_SUPABASE_URL e SUPABASE_SECRET_KEY são obrigatórios para o sync-broadcasts."
    );
  }

  const supabase = createClient(url, secretKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  return {
    async getCandidateFixtures({ startUtc, endUtc, fixtureId }) {
      let query = supabase
        .from("fixtures")
        .select(
          `
          id,
          competition_id,
          effective_kickoff_at,
          competition:competitions!inner(name),
          home_team:teams!fixtures_home_team_id_fkey(name),
          away_team:teams!fixtures_away_team_id_fkey(name),
          broadcasts(id, status, is_manual_override, last_checked_at)
        `
        )
        .eq("effective_status", "scheduled")
        .order("effective_kickoff_at", { ascending: true });

      if (fixtureId) {
        query = query.eq("id", fixtureId);
      } else {
        query = query
          .gte("effective_kickoff_at", startUtc)
          .lt("effective_kickoff_at", endUtc);
      }

      const { data, error } = await query;
      if (error) throw error;

      const rows = (data ?? []) as unknown as RawCandidateRow[];
      return rows.map(
        (row): BroadcastCandidateFixture => ({
          fixtureId: row.id,
          competitionId: row.competition_id,
          competitionName: row.competition.name,
          homeTeamName: row.home_team.name,
          awayTeamName: row.away_team.name,
          effectiveKickoffAt: row.effective_kickoff_at,
          broadcasts: (row.broadcasts ?? []).map((b) => ({
            id: b.id,
            status: b.status,
            isManualOverride: b.is_manual_override,
            lastCheckedAt: b.last_checked_at,
          })),
        })
      );
    },

    async saveGroundedBroadcastResult({
      fixtureId,
      result,
      checkedAtIso,
      needsReview,
    }) {
      const { data: manualRows, error: checkErr } = await supabase
        .from("broadcasts")
        .select("id")
        .eq("fixture_id", fixtureId)
        .eq("region_code", "BR")
        .eq("is_manual_override", true)
        .limit(1);

      if (checkErr) throw checkErr;
      if (manualRows && manualRows.length > 0) return;

      const { error: deleteErr } = await supabase
        .from("broadcasts")
        .delete()
        .eq("fixture_id", fixtureId)
        .eq("region_code", "BR")
        .eq("is_manual_override", false);

      if (deleteErr) throw deleteErr;

      const baseRow = {
        fixture_id: fixtureId,
        official_url: null,
        region_code: "BR",
        is_manual_override: false,
        source_type: "ai_grounded" as const,
        confidence: result.confidence,
        source_urls: result.sourceUrls,
        last_checked_at: checkedAtIso,
      };

      if (result.outcome === "confirmed") {
        const rows = result.channels.map((ch) => ({
          ...baseRow,
          status: "confirmed" as const,
          platform: ch.platform,
          channel_name: ch.channelName,
          verified_at: checkedAtIso,
        }));

        const { error: insertErr } = await supabase
          .from("broadcasts")
          .insert(rows);
        if (insertErr) throw insertErr;
      } else if (result.outcome === "no_brazil_broadcast") {
        const { error: insertErr } = await supabase.from("broadcasts").insert({
          ...baseRow,
          status: "not_on_supported_platforms",
          platform: null,
          channel_name: null,
          verified_at: checkedAtIso,
        });
        if (insertErr) throw insertErr;
      } else {
        const { error: insertErr } = await supabase.from("broadcasts").insert({
          ...baseRow,
          status: "unconfirmed",
          platform: null,
          channel_name: null,
        });
        if (insertErr) throw insertErr;
      }

      if (needsReview) {
        const { error: reviewErr } = await supabase
          .from("fixtures")
          .update({ needs_review: true, updated_at: checkedAtIso })
          .eq("id", fixtureId);
        if (reviewErr) throw reviewErr;
      }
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

    async saveGeminiSnapshot(snapshot) {
      const { error } = await supabase
        .from("gemini_broadcast_snapshots")
        .insert({
          sync_run_id: snapshot.syncRunId,
          model: snapshot.model,
          fixture_ids: snapshot.fixtureIds,
          request_payload: snapshot.requestPayload,
          response_payload: snapshot.responsePayload,
          error_message: snapshot.errorMessage ?? null,
        });
      if (error) {
        console.warn("Failed to save Gemini broadcast snapshot:", error.message);
      }
    },
  };
}

/**
 * Runs broadcasts sync using server environment configuration (GEMINI_API_KEY, API_FOOTBALL_DAYS_AHEAD).
 */
export async function executeConfiguredBroadcastsSync(options?: {
  jobName?: string;
  fixtureId?: string;
  force?: boolean;
}) {
  const geminiApiKey = process.env.GEMINI_API_KEY;
  if (!geminiApiKey) {
    return { missingApiKey: true as const };
  }

  const daysAheadEnv = Number(process.env.API_FOOTBALL_DAYS_AHEAD);
  const daysAhead =
    Number.isFinite(daysAheadEnv) && daysAheadEnv > 0 ? daysAheadEnv : 7;

  const store = createSupabaseBroadcastSyncStore();
  const result = await runBroadcastsSync({
    jobName: options?.jobName,
    daysAhead,
    fixtureId: options?.fixtureId,
    force: options?.force,
    searchBatch: (batch, context) =>
      searchBroadcastsWithGemini(batch, {
        apiKey: geminiApiKey,
        onSnapshot: context?.onSnapshot,
      }),
    store,
  });

  return { missingApiKey: false as const, result };
}
