import fs from "node:fs/promises";
import path from "node:path";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import {
  addDaysToBrasiliaDateKey,
  formatBrasiliaDateLabel,
  getBrasiliaDateKey,
  getBrasiliaDayUtcBounds,
  getLatestDataTimestampIso,
  isMatchFinished,
  isMatchVisibleOnPublicSchedule,
  sortMatchesByKickoff,
} from "../domain/schedule";
import type {
  AgendaDoDia,
  Clube,
  Competicao,
  ConfiancaTransmissao,
  EstadoTransmissao,
  FonteTransmissao,
  GroundingSource,
  Partida,
  Plataforma,
  SituacaoPartida,
  Transmissao,
} from "../domain/types";
import {
  createSeedMatchesForDate,
  SEED_COMPETITIONS,
} from "./seed-fixtures";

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
    source_type?: FonteTransmissao | null;
    confidence?: ConfiancaTransmissao | null;
    source_urls?: GroundingSource[] | null;
    last_checked_at?: string | null;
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
    sourceType: b.source_type ?? null,
    confidence: b.confidence ?? null,
    sourceUrls: b.source_urls ?? null,
    lastCheckedAt: b.last_checked_at ?? null,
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

const FIXTURE_SELECT_QUERY = `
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
  broadcasts(id, status, platform, channel_name, official_url, region_code, is_manual_override, verified_at, source_type, confidence, source_urls, last_checked_at)
`;

/**
 * Loads schedule for a specific Brasília calendar date (YYYY-MM-DD).
 */
export async function getScheduleForDate(
  dateKeyBrt: string,
  now: Date = new Date()
): Promise<AgendaDoDia> {
  const dateLabelPtBr = formatBrasiliaDateLabel(
    new Date(`${dateKeyBrt}T12:00:00-03:00`)
  );
  const { startUtc, endUtc } = getBrasiliaDayUtcBounds(dateKeyBrt);

  const supabase = getSupabaseServerClient();
  if (supabase) {
    const { data, error } = await supabase
      .from("fixtures")
      .select(FIXTURE_SELECT_QUERY)
      .gte("effective_kickoff_at", startUtc)
      .lt("effective_kickoff_at", endUtc)
      .order("effective_kickoff_at", { ascending: true });

    if (error) {
      console.error(
        `[repository] Erro ao carregar agenda para ${dateKeyBrt}:`,
        error.message
      );
      return {
        dateKeyBrt,
        dateLabelPtBr,
        generatedAtIso: now.toISOString(),
        matches: [],
        hasError: true,
        dataSource: "error",
      };
    }

    const rows = (data ?? []) as unknown as SupabaseFixtureRow[];
    return {
      dateKeyBrt,
      dateLabelPtBr,
      generatedAtIso: now.toISOString(),
      matches: rows.map(mapSupabaseFixture).filter(isMatchVisibleOnPublicSchedule),
      hasError: false,
      dataSource: "supabase",
    };
  }

  return {
    dateKeyBrt,
    dateLabelPtBr,
    generatedAtIso: now.toISOString(),
    matches: createSeedMatchesForDate(dateKeyBrt).filter(
      isMatchVisibleOnPublicSchedule
    ),
    hasError: false,
    dataSource: "seed",
  };
}

/**
 * Loads today's schedule (in Brasília timezone) from Supabase PostgreSQL,
 * falling back to the local seed fixtures when Supabase is not configured.
 */
export async function getTodaySchedule(
  now: Date = new Date()
): Promise<AgendaDoDia> {
  return getScheduleForDate(getBrasiliaDateKey(now), now);
}

export interface ScheduleWindowResult {
  matches: Partida[];
  hasError: boolean;
  dataSource: "supabase" | "seed" | "error";
}

/**
 * Loads matches across a relative Brasília day window [today - daysBack, today + daysForward),
 * returning error state when Supabase is configured but fails.
 */
export async function getScheduleWindowResult(
  daysBack: number = 0,
  daysForward: number = 7,
  now: Date = new Date(),
  options?: { includeNoBrazilBroadcast?: boolean }
): Promise<ScheduleWindowResult> {
  const todayKey = getBrasiliaDateKey(now);
  const startDateKey = addDaysToBrasiliaDateKey(todayKey, -daysBack);
  const endDateKey = addDaysToBrasiliaDateKey(todayKey, daysForward);
  const { startUtc } = getBrasiliaDayUtcBounds(startDateKey);
  const { endUtc } = getBrasiliaDayUtcBounds(endDateKey);
  const includeHidden = Boolean(options?.includeNoBrazilBroadcast);

  const supabase = getSupabaseServerClient();
  if (supabase) {
    const { data, error } = await supabase
      .from("fixtures")
      .select(FIXTURE_SELECT_QUERY)
      .gte("effective_kickoff_at", startUtc)
      .lt("effective_kickoff_at", endUtc)
      .order("effective_kickoff_at", { ascending: true });

    if (error) {
      console.error(
        `[repository] Erro ao carregar janela de agenda (${startDateKey}..${endDateKey}):`,
        error.message
      );
      return { matches: [], hasError: true, dataSource: "error" };
    }

    const rows = (data ?? []) as unknown as SupabaseFixtureRow[];
    const mapped = rows.map(mapSupabaseFixture);
    return {
      matches: includeHidden
        ? mapped
        : mapped.filter(isMatchVisibleOnPublicSchedule),
      hasError: false,
      dataSource: "supabase",
    };
  }

  const allMatches: Partida[] = [];
  for (let i = -daysBack; i < daysForward; i++) {
    const dateKey = addDaysToBrasiliaDateKey(todayKey, i);
    const seed = createSeedMatchesForDate(dateKey);
    allMatches.push(
      ...(includeHidden ? seed : seed.filter(isMatchVisibleOnPublicSchedule))
    );
  }
  return {
    matches: sortMatchesByKickoff(allMatches),
    hasError: false,
    dataSource: "seed",
  };
}

/**
 * Loads matches across a relative Brasília day window [today - daysBack, today + daysForward).
 */
export async function getScheduleWindow(
  daysBack: number = 0,
  daysForward: number = 7,
  now: Date = new Date(),
  options?: { includeNoBrazilBroadcast?: boolean }
): Promise<Partida[]> {
  const result = await getScheduleWindowResult(daysBack, daysForward, now, options);
  return result.matches;
}

/**
 * Loads upcoming matches with explicit error status for public schedule pages.
 */
export async function getUpcomingScheduleResult(
  days: number = 7,
  now: Date = new Date(),
  options?: { includeNoBrazilBroadcast?: boolean }
): Promise<ScheduleWindowResult> {
  return getScheduleWindowResult(0, days, now, options);
}

/**
 * Loads matches across multiple upcoming Brasília days (used for weekend, platform, and competition pages).
 */
export async function getUpcomingSchedule(
  days: number = 7,
  now: Date = new Date(),
  options?: { includeNoBrazilBroadcast?: boolean }
): Promise<Partida[]> {
  return getScheduleWindow(0, days, now, options);
}

export async function getActiveCompetitions(): Promise<Competicao[]> {
  const supabase = getSupabaseServerClient();
  if (supabase) {
    const { data, error } = await supabase
      .from("competitions")
      .select(
        "id, slug, name, short_name, country, default_platform, default_channel_name"
      )
      .eq("is_active", true)
      .order("display_order", { ascending: true });

    if (!error && data) {
      return data.map((row) => ({
        id: row.id as string,
        slug: row.slug as string,
        name: row.name as string,
        shortName: row.short_name as string,
        country: row.country as string,
        defaultPlatform: row.default_platform as Plataforma | null,
        defaultChannelName: row.default_channel_name as string | null,
      }));
    }
  }

  return SEED_COMPETITIONS;
}

export async function getCompetitionBySlug(
  slug: string
): Promise<Competicao | null> {
  const competitions = await getActiveCompetitions();
  return competitions.find((c) => c.slug === slug) ?? null;
}

export async function getMatchBySlug(
  slug: string,
  now: Date = new Date()
): Promise<Partida | null> {
  const supabase = getSupabaseServerClient();
  if (supabase) {
    const { data, error } = await supabase
      .from("fixtures")
      .select(FIXTURE_SELECT_QUERY)
      .eq("slug", slug)
      .maybeSingle();

    if (!error && data) {
      const mapped = mapSupabaseFixture(data as unknown as SupabaseFixtureRow);
      return isMatchVisibleOnPublicSchedule(mapped) ? mapped : null;
    }
  }

  const windowMatches = await getScheduleWindow(7, 14, now);
  return windowMatches.find((m) => m.slug === slug) ?? null;
}

export async function getTeamBySlug(slug: string): Promise<Clube | null> {
  const supabase = getSupabaseServerClient();
  if (supabase) {
    const { data, error } = await supabase
      .from("teams")
      .select("id, slug, name, short_name")
      .eq("slug", slug)
      .maybeSingle();

    if (!error && data) {
      return {
        id: data.id as string,
        slug: data.slug as string,
        name: data.name as string,
        shortName: data.short_name as string,
      };
    }
  }

  const seed = createSeedMatchesForDate(getBrasiliaDateKey());
  for (const match of seed) {
    if (match.homeTeam.slug === slug) return match.homeTeam;
    if (match.awayTeam.slug === slug) return match.awayTeam;
  }
  return null;
}

export async function getTeamSchedule(
  teamSlug: string,
  now: Date = new Date()
): Promise<{
  team: Clube;
  upcomingMatches: Partida[];
  recentMatches: Partida[];
  allMatches: Partida[];
} | null> {
  const [team, windowMatches] = await Promise.all([
    getTeamBySlug(teamSlug),
    getScheduleWindow(14, 30, now),
  ]);
  if (!team) return null;

  const teamMatches = windowMatches.filter(
    (m) => m.homeTeam.slug === teamSlug || m.awayTeam.slug === teamSlug
  );
  const upcomingMatches = teamMatches.filter((m) => !isMatchFinished(m, now));
  const recentMatches = teamMatches
    .filter((m) => isMatchFinished(m, now))
    .sort(
      (a, b) =>
        new Date(b.effectiveKickoffAt).getTime() -
        new Date(a.effectiveKickoffAt).getTime()
    );

  return {
    team,
    upcomingMatches,
    recentMatches,
    allMatches: teamMatches,
  };
}

export async function getMatchesForSitemap(
  now: Date = new Date()
): Promise<Partida[]> {
  return getScheduleWindow(7, 14, now);
}

export async function getActiveTeamsForSitemap(
  now: Date = new Date()
): Promise<Array<{ slug: string; lastModified: Date }>> {
  const matches = await getScheduleWindow(7, 14, now);
  const bySlug = new Map<string, Partida[]>();

  for (const match of matches) {
    for (const team of [match.homeTeam, match.awayTeam]) {
      const list = bySlug.get(team.slug) ?? [];
      list.push(match);
      bySlug.set(team.slug, list);
    }
  }

  return Array.from(bySlug.entries()).map(([slug, teamMatches]) => ({
    slug,
    lastModified: new Date(
      getLatestDataTimestampIso(teamMatches, now.toISOString())
    ),
  }));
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
