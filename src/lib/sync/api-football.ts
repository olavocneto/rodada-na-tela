import {
  addDaysToBrasiliaDateKey,
  getBrasiliaDateKey,
  isSameInstant,
} from "../domain/schedule";
import type { SituacaoPartida } from "../domain/types";

export interface ApiFootballRawFixture {
  fixture: {
    id: number;
    date: string;
    status: { short: string };
    venue?: { name?: string | null } | null;
  };
  league: {
    id: number;
    season: number;
    round?: string | null;
  };
  teams: {
    home: { id: number; name: string; logo?: string | null };
    away: { id: number; name: string; logo?: string | null };
  };
  goals: {
    home: number | null;
    away: number | null;
  };
}

export interface NormalizedFixture {
  apiFootballFixtureId: number;
  apiFootballLeagueId: number;
  seasonYear: number;
  roundName: string | null;
  venueName: string | null;
  syncedKickoffAt: string;
  syncedStatus: SituacaoPartida;
  homeScore: number | null;
  awayScore: number | null;
  homeTeam: {
    apiFootballTeamId: number;
    name: string;
    shortName: string;
    slug: string;
    logoUrl: string | null;
  };
  awayTeam: {
    apiFootballTeamId: number;
    name: string;
    shortName: string;
    slug: string;
    logoUrl: string | null;
  };
  slug: string;
}

export interface FixtureChangeEvent {
  eventType: "kickoff_changed" | "postponed" | "cancelled";
  eventFingerprint: string;
  payload: Record<string, string>;
}

export function slugify(input: string): string {
  return input
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

function toShortName(name: string): string {
  const cleaned = name
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-zA-Z0-9]/g, "")
    .toUpperCase();
  return cleaned.slice(0, 3) || "CLB";
}

export function mapApiFootballStatus(shortStatus: string): SituacaoPartida {
  const code = shortStatus.toUpperCase();
  if (["1H", "HT", "2H", "ET", "BT", "P", "LIVE"].includes(code)) return "live";
  if (["FT", "AET", "PEN"].includes(code)) return "finished";
  if (["PST", "SUSP", "INT"].includes(code)) return "postponed";
  if (["CANC", "ABD", "AWD", "WO"].includes(code)) return "cancelled";
  return "scheduled";
}

export function buildBatchDateWindow(
  now: Date = new Date(),
  daysAhead: number = 7
): string[] {
  const startKey = getBrasiliaDateKey(now);
  const dates: string[] = [];
  for (let i = 0; i < daysAhead; i++) {
    dates.push(addDaysToBrasiliaDateKey(startKey, i));
  }
  return dates;
}

export function normalizeApiFootballFixture(
  raw: ApiFootballRawFixture
): NormalizedFixture {
  const syncedKickoffAt = new Date(raw.fixture.date).toISOString();
  const dateKeyBrt = getBrasiliaDateKey(new Date(syncedKickoffAt));
  const homeSlug = slugify(raw.teams.home.name);
  const awaySlug = slugify(raw.teams.away.name);

  return {
    apiFootballFixtureId: raw.fixture.id,
    apiFootballLeagueId: raw.league.id,
    seasonYear: raw.league.season,
    roundName: raw.league.round ?? null,
    venueName: raw.fixture.venue?.name ?? null,
    syncedKickoffAt,
    syncedStatus: mapApiFootballStatus(raw.fixture.status.short),
    homeScore: raw.goals.home,
    awayScore: raw.goals.away,
    homeTeam: {
      apiFootballTeamId: raw.teams.home.id,
      name: raw.teams.home.name,
      shortName: toShortName(raw.teams.home.name),
      slug: homeSlug,
      logoUrl: raw.teams.home.logo ?? null,
    },
    awayTeam: {
      apiFootballTeamId: raw.teams.away.id,
      name: raw.teams.away.name,
      shortName: toShortName(raw.teams.away.name),
      slug: awaySlug,
      logoUrl: raw.teams.away.logo ?? null,
    },
    slug: `${homeSlug}-x-${awaySlug}-${dateKeyBrt}-${raw.fixture.id}`,
  };
}

export function detectFixtureChanges(params: {
  previousEffectiveKickoffAt: string;
  previousEffectiveStatus: SituacaoPartida;
  nextEffectiveKickoffAt: string;
  nextEffectiveStatus: SituacaoPartida;
}): FixtureChangeEvent[] {
  const events: FixtureChangeEvent[] = [];

  if (params.nextEffectiveStatus !== params.previousEffectiveStatus) {
    if (params.nextEffectiveStatus === "postponed") {
      events.push({
        eventType: "postponed",
        eventFingerprint: `postponed:${params.nextEffectiveKickoffAt}`,
        payload: {
          previousStatus: params.previousEffectiveStatus,
          nextStatus: params.nextEffectiveStatus,
        },
      });
    } else if (params.nextEffectiveStatus === "cancelled") {
      events.push({
        eventType: "cancelled",
        eventFingerprint: `cancelled:${params.nextEffectiveKickoffAt}`,
        payload: {
          previousStatus: params.previousEffectiveStatus,
          nextStatus: params.nextEffectiveStatus,
        },
      });
    }
  }

  if (
    !isSameInstant(
      params.nextEffectiveKickoffAt,
      params.previousEffectiveKickoffAt
    ) &&
    params.nextEffectiveStatus !== "cancelled"
  ) {
    events.push({
      eventType: "kickoff_changed",
      eventFingerprint: `kickoff:${new Date(params.previousEffectiveKickoffAt).toISOString()}->${new Date(params.nextEffectiveKickoffAt).toISOString()}`,
      payload: {
        previousKickoffAt: params.previousEffectiveKickoffAt,
        nextKickoffAt: params.nextEffectiveKickoffAt,
      },
    });
  }

  return events;
}

/**
 * Fetches fixtures for a single YYYY-MM-DD date (America/Sao_Paulo) from API-Football v3.
 * Must only be called from server-side code.
 */
export async function fetchApiFootballFixturesByDate(
  dateKey: string,
  apiKey: string
): Promise<ApiFootballRawFixture[]> {
  const url = new URL("https://v3.football.api-sports.io/fixtures");
  url.searchParams.set("date", dateKey);
  url.searchParams.set("timezone", "America/Sao_Paulo");

  const response = await fetch(url.toString(), {
    headers: {
      "x-apisports-key": apiKey,
    },
    cache: "no-store",
  });

  if (!response.ok) {
    throw new Error(`API-Football HTTP ${response.status}`);
  }

  const json = (await response.json()) as {
    errors?: Record<string, string> | unknown[];
    response?: ApiFootballRawFixture[];
  };

  if (
    json.errors &&
    !Array.isArray(json.errors) &&
    Object.keys(json.errors).length > 0
  ) {
    throw new Error(`API-Football error: ${JSON.stringify(json.errors)}`);
  }

  return json.response ?? [];
}
