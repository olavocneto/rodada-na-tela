// Supabase Edge Function: sync-fixtures
// Scheduled 1x/day at 06:00 BRT (09:00 UTC) via pg_cron.
// Calls the Next.js server sync endpoint or runs directly against Supabase + API-Football.

import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const BRASILIA_TZ = "America/Sao_Paulo";

function getBrasiliaDateKey(date: Date): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: BRASILIA_TZ,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(date);
}

function addDays(dateKey: string, days: number): string {
  const base = new Date(`${dateKey}T12:00:00-03:00`);
  return getBrasiliaDateKey(new Date(base.getTime() + days * 86_400_000));
}

function mapStatus(shortCode: string): string {
  const code = shortCode.toUpperCase();
  if (["1H", "HT", "2H", "ET", "BT", "P", "LIVE"].includes(code)) return "live";
  if (["FT", "AET", "PEN"].includes(code)) return "finished";
  if (["PST", "SUSP", "INT"].includes(code)) return "postponed";
  if (["CANC", "ABD", "AWD", "WO"].includes(code)) return "cancelled";
  return "scheduled";
}

function slugify(input: string): string {
  return input
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

Deno.serve(async (req) => {
  const cronSecret = Deno.env.get("SYNC_CRON_SECRET");
  const authHeader = req.headers.get("Authorization");
  if (!cronSecret || authHeader !== `Bearer ${cronSecret}`) {
    return new Response(JSON.stringify({ error: "Unauthorized" }), {
      status: 401,
      headers: { "Content-Type": "application/json" },
    });
  }

  const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
  const apiKey = Deno.env.get("API_FOOTBALL_KEY");

  if (!apiKey) {
    return new Response(JSON.stringify({ error: "API_FOOTBALL_KEY missing" }), {
      status: 500,
      headers: { "Content-Type": "application/json" },
    });
  }

  const supabase = createClient(supabaseUrl, serviceKey);
  const { data: run } = await supabase
    .from("sync_runs")
    .insert({ job_name: "sync-fixtures", status: "running" })
    .select("id")
    .single();

  let requestsUsed = 0;
  let fixturesUpserted = 0;
  let changesDetected = 0;

  try {
    const { data: comps } = await supabase
      .from("competitions")
      .select(
        "id, api_football_league_id, default_platform, default_channel_name, default_official_url"
      )
      .eq("is_active", true)
      .not("api_football_league_id", "is", null);

    const compByLeague = new Map(
      (comps ?? []).map((c) => [c.api_football_league_id, c])
    );

    const daysAheadEnv = Number(Deno.env.get("API_FOOTBALL_DAYS_AHEAD"));
    const daysAhead =
      Number.isFinite(daysAheadEnv) && daysAheadEnv > 0 ? daysAheadEnv : 7;

    const startKey = getBrasiliaDateKey(new Date());
    for (let i = 0; i < daysAhead; i++) {
      const dateKey = addDays(startKey, i);
      const res = await fetch(
        `https://v3.football.api-sports.io/fixtures?date=${dateKey}&timezone=America/Sao_Paulo`,
        { headers: { "x-apisports-key": apiKey } }
      );
      requestsUsed += 1;
      if (!res.ok) throw new Error(`API-Football HTTP ${res.status}`);
      const payload = await res.json();
      if (
        payload.errors &&
        !Array.isArray(payload.errors) &&
        Object.keys(payload.errors).length > 0
      ) {
        const errorStr = JSON.stringify(payload.errors);
        if (
          i > 0 &&
          errorStr.includes("Free plans do not have access to this date")
        ) {
          break;
        }
        throw new Error(`API-Football error: ${errorStr}`);
      }

      for (const raw of payload.response ?? []) {
        const comp = compByLeague.get(raw.league?.id);
        if (!comp) continue;

        const syncedKickoffAt = new Date(raw.fixture.date).toISOString();
        const syncedStatus = mapStatus(raw.fixture.status?.short ?? "NS");

        const { data: existing } = await supabase
          .from("fixtures")
          .select("id, synced_kickoff_at, synced_status, effective_kickoff_at, effective_status, needs_review")
          .eq("api_football_fixture_id", raw.fixture.id)
          .maybeSingle();

        const { data: overrides } = existing
          ? await supabase
              .from("manual_corrections")
              .select("field_name, override_value")
              .eq("entity_type", "fixture")
              .eq("entity_id", existing.id)
              .eq("is_active", true)
          : { data: [] };

        const kickoffOverride = (overrides ?? []).find((o) => o.field_name === "kickoff_at");
        const statusOverride = (overrides ?? []).find((o) => o.field_name === "status");

        const effectiveKickoffAt = kickoffOverride
          ? new Date(kickoffOverride.override_value).toISOString()
          : syncedKickoffAt;
        const effectiveStatus = statusOverride ? statusOverride.override_value : syncedStatus;
        const sameSyncedKickoff = existing
          ? new Date(existing.synced_kickoff_at).getTime() === new Date(syncedKickoffAt).getTime()
          : true;
        const needsReview = Boolean(
          existing?.needs_review ||
            (existing &&
              ((kickoffOverride && !sameSyncedKickoff) ||
                (statusOverride && existing.synced_status !== syncedStatus)))
        );

        const homeSlug = slugify(raw.teams.home.name);
        const awaySlug = slugify(raw.teams.away.name);
        const { data: homeTeam } = await supabase
          .from("teams")
          .upsert(
            {
              api_football_team_id: raw.teams.home.id,
              slug: homeSlug,
              name: raw.teams.home.name,
              short_name: homeSlug.slice(0, 3).toUpperCase(),
              logo_url: raw.teams.home.logo ?? null,
            },
            { onConflict: "api_football_team_id" }
          )
          .select("id")
          .single();

        const { data: awayTeam } = await supabase
          .from("teams")
          .upsert(
            {
              api_football_team_id: raw.teams.away.id,
              slug: awaySlug,
              name: raw.teams.away.name,
              short_name: awaySlug.slice(0, 3).toUpperCase(),
              logo_url: raw.teams.away.logo ?? null,
            },
            { onConflict: "api_football_team_id" }
          )
          .select("id")
          .single();

        const matchSlug = `${homeSlug}-x-${awaySlug}-${getBrasiliaDateKey(new Date(syncedKickoffAt))}-${raw.fixture.id}`;
        const { data: upserted } = await supabase
          .from("fixtures")
          .upsert(
            {
              api_football_fixture_id: raw.fixture.id,
              competition_id: comp.id,
              home_team_id: homeTeam!.id,
              away_team_id: awayTeam!.id,
              slug: matchSlug,
              round_name: raw.league.round ?? null,
              venue_name: raw.fixture.venue?.name ?? null,
              synced_kickoff_at: syncedKickoffAt,
              synced_status: syncedStatus,
              effective_kickoff_at: effectiveKickoffAt,
              effective_status: effectiveStatus,
              home_score: raw.goals?.home ?? null,
              away_score: raw.goals?.away ?? null,
              needs_review: needsReview,
              last_synced_at: new Date().toISOString(),
            },
            { onConflict: "api_football_fixture_id" }
          )
          .select("id")
          .single();

        fixturesUpserted += 1;

        if (existing && upserted) {
          const prevEffIso = new Date(existing.effective_kickoff_at).toISOString();
          if (effectiveKickoffAt !== prevEffIso) {
            await supabase.from("fixture_change_events").upsert(
              {
                fixture_id: upserted.id,
                event_type: "kickoff_changed",
                event_fingerprint: `kickoff:${prevEffIso}->${effectiveKickoffAt}`,
                payload: {
                  previousKickoffAt: prevEffIso,
                  nextKickoffAt: effectiveKickoffAt,
                },
              },
              { onConflict: "fixture_id,event_type,event_fingerprint" }
            );
            changesDetected += 1;
          }
          if (
            effectiveStatus !== existing.effective_status &&
            (effectiveStatus === "postponed" || effectiveStatus === "cancelled")
          ) {
            await supabase.from("fixture_change_events").upsert(
              {
                fixture_id: upserted.id,
                event_type: effectiveStatus,
                event_fingerprint: `${effectiveStatus}:${effectiveKickoffAt}`,
                payload: { previousStatus: existing.effective_status, nextStatus: effectiveStatus },
              },
              { onConflict: "fixture_id,event_type,event_fingerprint" }
            );
            changesDetected += 1;
          }
        }
      }
    }

    await supabase
      .from("sync_runs")
      .update({
        status: "succeeded",
        requests_used: requestsUsed,
        fixtures_upserted: fixturesUpserted,
        changes_detected: changesDetected,
        finished_at: new Date().toISOString(),
      })
      .eq("id", run!.id);

    return new Response(
      JSON.stringify({ status: "succeeded", requestsUsed, fixturesUpserted, changesDetected }),
      { headers: { "Content-Type": "application/json" } }
    );
  } catch (err) {
    const message = err instanceof Error ? err.message : "Unknown sync error";
    await supabase
      .from("sync_runs")
      .update({
        status: "failed",
        requests_used: requestsUsed,
        fixtures_upserted: fixturesUpserted,
        changes_detected: changesDetected,
        error_message: message,
        finished_at: new Date().toISOString(),
      })
      .eq("id", run!.id);

    return new Response(JSON.stringify({ status: "failed", error: message }), {
      status: 502,
      headers: { "Content-Type": "application/json" },
    });
  }
});
