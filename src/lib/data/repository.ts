import fs from "node:fs/promises";
import path from "node:path";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import {
  formatBrasiliaDateLabel,
  getBrasiliaDateKey,
  getBrasiliaDayUtcBounds,
} from "../domain/schedule";
import type {
  AgendaDoDia,
  EstadoTransmissao,
  Partida,
  Plataforma,
  SituacaoPartida,
  Transmissao,
} from "../domain/types";
import { createSeedMatchesForDate } from "./seed-fixtures";

interface LocalStoreSchema {
  markingsByDevice: Record<string, string[]>;
}

const DEFAULT_LOCAL_STORE_PATH = path.join(
  process.cwd(),
  ".data",
  "local-store.json"
);

function getSupabaseServerClient(): SupabaseClient | null {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key =
    process.env.SUPABASE_SECRET_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

  if (!url || !key) return null;

  return createClient(url, key, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  });
}

async function readLocalStore(
  storePath: string = DEFAULT_LOCAL_STORE_PATH
): Promise<LocalStoreSchema> {
  try {
    const raw = await fs.readFile(/*turbopackIgnore: true*/ storePath, "utf8");
    const parsed = JSON.parse(raw) as Partial<LocalStoreSchema>;
    return {
      markingsByDevice: parsed.markingsByDevice ?? {},
    };
  } catch {
    return { markingsByDevice: {} };
  }
}

async function writeLocalStore(
  data: LocalStoreSchema,
  storePath: string = DEFAULT_LOCAL_STORE_PATH
): Promise<void> {
  await fs.mkdir(/*turbopackIgnore: true*/ path.dirname(storePath), {
    recursive: true,
  });
  await fs.writeFile(
    /*turbopackIgnore: true*/ storePath,
    JSON.stringify(data, null, 2),
    "utf8"
  );
}

interface SupabaseFixtureRow {
  id: string;
  api_football_fixture_id: number | null;
  slug: string;
  round_name: string | null;
  venue_name: string | null;
  synced_kickoff_at: string;
  synced_status: SituacaoPartida;
  effective_kickoff_at: string;
  effective_status: SituacaoPartida;
  home_score: number | null;
  away_score: number | null;
  needs_review: boolean;
  last_synced_at: string | null;
  competition: {
    id: string;
    slug: string;
    name: string;
    short_name: string;
    country: string;
    default_platform: Plataforma | null;
    default_channel_name: string | null;
  };
  home_team: {
    id: string;
    slug: string;
    name: string;
    short_name: string;
  };
  away_team: {
    id: string;
    slug: string;
    name: string;
    short_name: string;
  };
  broadcasts: Array<{
    id: string;
    status: EstadoTransmissao;
    platform: Plataforma | null;
    channel_name: string | null;
    official_url: string | null;
    region_code: string;
    is_manual_override: boolean;
    verified_at: string | null;
  }>;
}

function mapSupabaseFixture(row: SupabaseFixtureRow): Partida {
  const broadcasts: Transmissao[] = (row.broadcasts ?? []).map((b) => ({
    id: b.id,
    status: b.status,
    platform: b.platform,
    channelName: b.channel_name,
    officialUrl: b.official_url,
    regionCode: b.region_code,
    isManualOverride: b.is_manual_override,
    verifiedAt: b.verified_at,
  }));

  return {
    id: row.id,
    apiFootballFixtureId: row.api_football_fixture_id,
    slug: row.slug,
    competition: {
      id: row.competition.id,
      slug: row.competition.slug,
      name: row.competition.name,
      shortName: row.competition.short_name,
      country: row.competition.country,
      defaultPlatform: row.competition.default_platform,
      defaultChannelName: row.competition.default_channel_name,
    },
    homeTeam: {
      id: row.home_team.id,
      slug: row.home_team.slug,
      name: row.home_team.name,
      shortName: row.home_team.short_name,
    },
    awayTeam: {
      id: row.away_team.id,
      slug: row.away_team.slug,
      name: row.away_team.name,
      shortName: row.away_team.short_name,
    },
    roundName: row.round_name,
    venueName: row.venue_name,
    syncedKickoffAt: row.synced_kickoff_at,
    syncedStatus: row.synced_status,
    effectiveKickoffAt: row.effective_kickoff_at,
    effectiveStatus: row.effective_status,
    homeScore: row.home_score,
    awayScore: row.away_score,
    needsReview: row.needs_review,
    lastSyncedAt: row.last_synced_at,
    broadcasts,
  };
}

/**
 * Loads today's schedule (in Brasília timezone) from Supabase PostgreSQL,
 * falling back to the local seed fixtures when Supabase is not configured.
 */
export async function getTodaySchedule(now: Date = new Date()): Promise<AgendaDoDia> {
  const dateKeyBrt = getBrasiliaDateKey(now);
  const dateLabelPtBr = formatBrasiliaDateLabel(now);
  const { startUtc, endUtc } = getBrasiliaDayUtcBounds(dateKeyBrt);

  const supabase = getSupabaseServerClient();
  if (supabase) {
    const { data, error } = await supabase
      .from("fixtures")
      .select(
        `
        id,
        api_football_fixture_id,
        slug,
        round_name,
        venue_name,
        synced_kickoff_at,
        synced_status,
        effective_kickoff_at,
        effective_status,
        home_score,
        away_score,
        needs_review,
        last_synced_at,
        competition:competitions!inner(id, slug, name, short_name, country, default_platform, default_channel_name),
        home_team:teams!fixtures_home_team_id_fkey(id, slug, name, short_name),
        away_team:teams!fixtures_away_team_id_fkey(id, slug, name, short_name),
        broadcasts(id, status, platform, channel_name, official_url, region_code, is_manual_override, verified_at)
      `
      )
      .gte("effective_kickoff_at", startUtc)
      .lt("effective_kickoff_at", endUtc)
      .order("effective_kickoff_at", { ascending: true });

    if (!error && data) {
      const rows = data as unknown as SupabaseFixtureRow[];
      return {
        dateKeyBrt,
        dateLabelPtBr,
        generatedAtIso: now.toISOString(),
        matches: rows.map(mapSupabaseFixture),
      };
    }
  }

  return {
    dateKeyBrt,
    dateLabelPtBr,
    generatedAtIso: now.toISOString(),
    matches: createSeedMatchesForDate(dateKeyBrt),
  };
}

/**
 * Retrieves marked fixture IDs for an anonymous fan device token.
 */
export async function getMarkedFixtureIds(
  deviceToken: string,
  options?: { localStorePath?: string }
): Promise<string[]> {
  if (!deviceToken) return [];

  const supabase = getSupabaseServerClient();
  if (supabase && process.env.SUPABASE_SECRET_KEY) {
    const { data: device } = await supabase
      .from("fan_devices")
      .select("id")
      .eq("device_token", deviceToken)
      .maybeSingle();

    if (!device) return [];

    const { data: reminders } = await supabase
      .from("fixture_reminders")
      .select("fixture_id")
      .eq("fan_device_id", device.id)
      .eq("is_active", true);

    return (reminders ?? []).map((r) => r.fixture_id as string);
  }

  const store = await readLocalStore(options?.localStorePath);
  return store.markingsByDevice[deviceToken] ?? [];
}

/**
 * Toggles a fixture marking for an anonymous fan device token and persists it.
 */
export async function setFixtureMarking(
  params: {
    deviceToken: string;
    fixtureId: string;
    marked: boolean;
  },
  options?: { localStorePath?: string }
): Promise<string[]> {
  const { deviceToken, fixtureId, marked } = params;
  const supabase = getSupabaseServerClient();

  if (supabase && process.env.SUPABASE_SECRET_KEY) {
    const { data: device, error: deviceError } = await supabase
      .from("fan_devices")
      .upsert(
        {
          device_token: deviceToken,
          last_seen_at: new Date().toISOString(),
        },
        { onConflict: "device_token" }
      )
      .select("id")
      .single();

    if (!deviceError && device) {
      await supabase.from("fixture_reminders").upsert(
        {
          fan_device_id: device.id,
          fixture_id: fixtureId,
          is_active: marked,
          updated_at: new Date().toISOString(),
        },
        { onConflict: "fan_device_id,fixture_id" }
      );

      return getMarkedFixtureIds(deviceToken, options);
    }
  }

  const store = await readLocalStore(options?.localStorePath);
  const current = new Set(store.markingsByDevice[deviceToken] ?? []);
  if (marked) {
    current.add(fixtureId);
  } else {
    current.delete(fixtureId);
  }
  const updated = Array.from(current);
  store.markingsByDevice[deviceToken] = updated;
  await writeLocalStore(store, options?.localStorePath);
  return updated;
}
