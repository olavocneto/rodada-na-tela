import type {
  CorrecaoManual,
  EstadoTransmissao,
  Partida,
  Plataforma,
  SituacaoPartida,
  SlotTimeline,
  Transmissao,
} from "./types";

export const BRASILIA_TIMEZONE = "America/Sao_Paulo";

/**
 * Returns YYYY-MM-DD in America/Sao_Paulo timezone.
 */
export function getBrasiliaDateKey(date: Date = new Date()): string {
  const formatter = new Intl.DateTimeFormat("en-CA", {
    timeZone: BRASILIA_TIMEZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  });
  return formatter.format(date);
}

/**
 * Returns human-readable Portuguese date label in Brasília timezone (e.g., "sexta-feira, 4 de dezembro").
 */
export function formatBrasiliaDateLabel(date: Date = new Date()): string {
  const formatter = new Intl.DateTimeFormat("pt-BR", {
    timeZone: BRASILIA_TIMEZONE,
    weekday: "long",
    day: "numeric",
    month: "long",
  });
  return formatter.format(date);
}

/**
 * Returns HH:mm in the specified timezone (defaults to runtime/user local timezone).
 */
export function formatLocalTime(isoDate: string, timeZone?: string): string {
  const formatter = new Intl.DateTimeFormat("pt-BR", {
    ...(timeZone ? { timeZone } : {}),
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  });
  return formatter.format(new Date(isoDate));
}

/**
 * Returns DD/MM in the specified timezone (defaults to runtime/user local timezone).
 */
export function formatLocalShortDate(isoDate: string, timeZone?: string): string {
  const formatter = new Intl.DateTimeFormat("pt-BR", {
    ...(timeZone ? { timeZone } : {}),
    day: "2-digit",
    month: "2-digit",
  });
  return formatter.format(new Date(isoDate));
}

/**
 * Returns human-readable Portuguese date label in the specified timezone (defaults to runtime/user local timezone).
 */
export function formatLocalDateLabel(date: Date = new Date(), timeZone?: string): string {
  const formatter = new Intl.DateTimeFormat("pt-BR", {
    ...(timeZone ? { timeZone } : {}),
    weekday: "long",
    day: "numeric",
    month: "long",
  });
  return formatter.format(date);
}

/**
 * Returns HH:mm in Brasília timezone.
 */
export function formatBrasiliaTime(isoDate: string): string {
  return formatLocalTime(isoDate, BRASILIA_TIMEZONE);
}

/**
 * Returns DD/MM in Brasília timezone.
 */
export function formatBrasiliaShortDate(isoDate: string): string {
  return formatLocalShortDate(isoDate, BRASILIA_TIMEZONE);
}

/**
 * Formats an ISO timestamp in America/Sao_Paulo with explicit -03:00 offset
 * (Brazil has not observed DST since 2019).
 */
export function formatBrasiliaIso(isoDate: string): string {
  const date = new Date(isoDate);
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: BRASILIA_TIMEZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
  }).formatToParts(date);

  const get = (type: Intl.DateTimeFormatPartTypes) =>
    parts.find((p) => p.type === type)?.value ?? "00";

  const hour = get("hour") === "24" ? "00" : get("hour");
  return `${get("year")}-${get("month")}-${get("day")}T${hour}:${get("minute")}:${get("second")}-03:00`;
}

/**
 * Returns the effective display status for a match, treating elapsed matches
 * as "finished" even if the upstream sync hasn't updated yet.
 */
export function getEffectiveMatchStatus(
  match: Pick<Partida, "effectiveStatus" | "effectiveKickoffAt">,
  now: Date = new Date()
): SituacaoPartida {
  return isMatchFinished(match, now) ? "finished" : match.effectiveStatus;
}

/**
 * Returns the latest sync/verification timestamp across matches, falling back to fallbackIso.
 */
export function getLatestDataTimestampIso(
  matches: Partida[],
  fallbackIso: string
): string {
  let latestMs = Number.NEGATIVE_INFINITY;

  const consider = (iso: string | null | undefined) => {
    if (!iso) return;
    const ms = new Date(iso).getTime();
    if (Number.isFinite(ms) && ms > latestMs) {
      latestMs = ms;
    }
  };

  for (const match of matches) {
    consider(match.lastSyncedAt);
    for (const b of match.broadcasts) {
      consider(b.verifiedAt);
      consider(b.lastCheckedAt);
    }
  }

  return Number.isFinite(latestMs)
    ? new Date(latestMs).toISOString()
    : fallbackIso;
}

/**
 * Converts a Brasília local date (YYYY-MM-DD) and HH:mm into a UTC ISO string.
 * Brazil does not observe DST since 2019 (fixed UTC-03:00).
 */
export function brasiliaLocalToUtcIso(dateKey: string, timeHHmm: string): string {
  return new Date(`${dateKey}T${timeHHmm}:00-03:00`).toISOString();
}

/**
 * Returns UTC ISO bounds [startUtc, endUtc) for a Brasília calendar date YYYY-MM-DD.
 */
export function getBrasiliaDayUtcBounds(dateKey: string): {
  startUtc: string;
  endUtc: string;
} {
  const start = new Date(`${dateKey}T00:00:00-03:00`);
  const end = new Date(start.getTime() + 24 * 60 * 60 * 1000);
  return {
    startUtc: start.toISOString(),
    endUtc: end.toISOString(),
  };
}

/**
 * Adds N calendar days to a Brasília YYYY-MM-DD date key.
 */
export function addDaysToBrasiliaDateKey(dateKey: string, days: number): string {
  const base = new Date(`${dateKey}T12:00:00-03:00`);
  const shifted = new Date(base.getTime() + days * 24 * 60 * 60 * 1000);
  return getBrasiliaDateKey(shifted);
}

/**
 * Returns tomorrow's YYYY-MM-DD date key in Brasília timezone.
 */
export function getTomorrowDateKey(now: Date = new Date()): string {
  return addDaysToBrasiliaDateKey(getBrasiliaDateKey(now), 1);
}

/**
 * Returns [Saturday, Sunday] YYYY-MM-DD date keys for the current/upcoming weekend in Brasília.
 */
export function getWeekendDateKeys(now: Date = new Date()): [string, string] {
  const todayKey = getBrasiliaDateKey(now);
  const weekday = new Date(`${todayKey}T12:00:00-03:00`).getUTCDay(); // 0=Sun .. 6=Sat
  const daysToSaturday = weekday === 0 ? -1 : 6 - weekday;
  const saturdayKey = addDaysToBrasiliaDateKey(todayKey, daysToSaturday);
  const sundayKey = addDaysToBrasiliaDateKey(saturdayKey, 1);
  return [saturdayKey, sundayKey];
}

export interface ScheduleFilterOptions {
  dateKey?: string;
  competitionSlug?: string;
  teamQuery?: string;
  platform?: Plataforma;
  freeOnly?: boolean;
  availableNow?: boolean;
  weekendOnly?: boolean;
}

export const MATCH_FINISH_THRESHOLD_MINUTES = 120;

/**
 * Determines whether a match should be treated as finished on public schedules:
 * explicitly 'finished' OR kickoff + 120 minutes has elapsed.
 * Postponed and cancelled matches remain visible with their status notice.
 */
export function isMatchFinished(
  match: Pick<Partida, "effectiveStatus" | "effectiveKickoffAt">,
  now: Date = new Date()
): boolean {
  if (match.effectiveStatus === "finished") return true;
  if (
    match.effectiveStatus === "postponed" ||
    match.effectiveStatus === "cancelled"
  ) {
    return false;
  }
  const kickoffMs = new Date(match.effectiveKickoffAt).getTime();
  return now.getTime() >= kickoffMs + MATCH_FINISH_THRESHOLD_MINUTES * 60_000;
}

export function isMatchVisibleOnPublicSchedule(match: Partida): boolean {
  if (match.broadcasts.length === 0) return true;
  const hasConfirmedOrUnconfirmed = match.broadcasts.some(
    (b) => b.status === "confirmed" || b.status === "unconfirmed"
  );
  if (hasConfirmedOrUnconfirmed) return true;
  return !match.broadcasts.every(
    (b) => b.status === "not_on_supported_platforms"
  );
}

/**
 * Filters matches by Brasília date, competition, club query, confirmed platform,
 * Disponível Agora, or weekend window.
 * Matches confirmed without Brazil broadcast are hidden from public schedule.
 */
export function filterMatches(
  matches: Partida[],
  filters: ScheduleFilterOptions,
  now: Date = new Date()
): Partida[] {
  const normalizedQuery = filters.teamQuery?.trim().toLowerCase() ?? "";
  const weekendKeys = filters.weekendOnly
    ? new Set(getWeekendDateKeys(now))
    : null;

  return matches.filter((match) => {
    if (!isMatchVisibleOnPublicSchedule(match)) {
      return false;
    }

    if (filters.dateKey) {
      const matchDateKey = getBrasiliaDateKey(new Date(match.effectiveKickoffAt));
      if (matchDateKey !== filters.dateKey) return false;
    }

    if (weekendKeys) {
      const matchDateKey = getBrasiliaDateKey(new Date(match.effectiveKickoffAt));
      if (!weekendKeys.has(matchDateKey)) return false;
    }

    if (
      filters.competitionSlug &&
      match.competition.slug !== filters.competitionSlug
    ) {
      return false;
    }

    if (normalizedQuery) {
      const haystack = `${match.homeTeam.name} ${match.homeTeam.shortName} ${match.awayTeam.name} ${match.awayTeam.shortName}`.toLowerCase();
      if (!haystack.includes(normalizedQuery)) return false;
    }

    if (filters.freeOnly) {
      const hasFreePlatform = match.broadcasts.some(
        (b) =>
          b.status === "confirmed" &&
          (b.platform === "youtube" || b.platform === "tv_aberta")
      );
      if (!hasFreePlatform) return false;
    } else if (filters.platform) {
      const hasPlatform = match.broadcasts.some(
        (b) => b.status === "confirmed" && b.platform === filters.platform
      );
      if (!hasPlatform) return false;
    }

    if (filters.availableNow && !isMatchAvailableNow(match, now)) {
      return false;
    }

    return true;
  });
}

export function getPlatformDisplay(platform: Plataforma): {
  name: string;
  accessLabel: string;
  fullLabel: string;
  isFree: boolean;
} {
  switch (platform) {
    case "youtube":
      return {
        name: "YouTube",
        accessLabel: "gratuito",
        fullLabel: "YouTube — gratuito",
        isFree: true,
      };
    case "disney_plus":
      return {
        name: "Disney+",
        accessLabel: "requer assinatura",
        fullLabel: "Disney+ — requer assinatura",
        isFree: false,
      };
    case "tv_aberta":
      return {
        name: "TV Aberta",
        accessLabel: "gratuito",
        fullLabel: "TV Aberta — gratuito",
        isFree: true,
      };
    case "tv_fechada":
      return {
        name: "TV Fechada",
        accessLabel: "requer assinatura",
        fullLabel: "TV Fechada — requer assinatura",
        isFree: false,
      };
    case "ppv":
      return {
        name: "Pay-per-view",
        accessLabel: "requer assinatura",
        fullLabel: "Pay-per-view — requer assinatura",
        isFree: false,
      };
    case "streaming_pago":
      return {
        name: "Streaming",
        accessLabel: "requer assinatura",
        fullLabel: "Streaming — requer assinatura",
        isFree: false,
      };
  }
}

export function getBroadcastStateLabel(status: EstadoTransmissao): string {
  switch (status) {
    case "confirmed":
      return "Transmissão confirmada";
    case "unconfirmed":
      return "Transmissão não confirmada";
    case "not_on_supported_platforms":
      return "Sem transmissão no Brasil";
  }
}

export function getMatchStatusLabel(status: SituacaoPartida): string {
  switch (status) {
    case "live":
      return "Ao vivo";
    case "scheduled":
      return "Agendada";
    case "finished":
      return "Encerrada";
    case "postponed":
      return "Adiada";
    case "cancelled":
      return "Cancelada";
  }
}

/**
 * Returns the primary broadcast to highlight on a match card.
 * Prefers confirmed YouTube (free) or confirmed Disney+, then unconfirmed, then not_on_supported_platforms.
 */
export function getPrimaryBroadcast(broadcasts: Transmissao[]): Transmissao | null {
  if (broadcasts.length === 0) return null;
  const confirmedYoutube = broadcasts.find(
    (b) => b.status === "confirmed" && b.platform === "youtube"
  );
  if (confirmedYoutube) return confirmedYoutube;
  const confirmedDisney = broadcasts.find(
    (b) => b.status === "confirmed" && b.platform === "disney_plus"
  );
  if (confirmedDisney) return confirmedDisney;
  const unconfirmed = broadcasts.find((b) => b.status === "unconfirmed");
  if (unconfirmed) return unconfirmed;
  return broadcasts[0];
}

/**
 * Determines whether a match qualifies for the "Disponível Agora" filter:
 * confirmed broadcast on YouTube or Disney+ AND (live OR starting within the next 30 minutes).
 */
export function isMatchAvailableNow(match: Partida, now: Date = new Date()): boolean {
  const hasConfirmedBroadcast = match.broadcasts.some(
    (b) => b.status === "confirmed" && b.platform !== null
  );
  if (!hasConfirmedBroadcast) return false;

  if (match.effectiveStatus === "live") return true;
  if (match.effectiveStatus !== "scheduled") return false;

  const kickoffMs = new Date(match.effectiveKickoffAt).getTime();
  const diffMinutes = (kickoffMs - now.getTime()) / (60 * 1000);
  return diffMinutes >= 0 && diffMinutes <= 30;
}

/**
 * Resolves effective fixture fields by applying active manual overrides without mutating synced values,
 * and flags needsReview if the upstream synced value drifted from a previous sync while overridden (ADR-0003).
 */
export function isSameInstant(a: string, b: string): boolean {
  return new Date(a).getTime() === new Date(b).getTime();
}

export function resolveFixtureWithOverrides(params: {
  previousSyncedKickoffAt: string;
  previousSyncedStatus: SituacaoPartida;
  incomingSyncedKickoffAt: string;
  incomingSyncedStatus: SituacaoPartida;
  activeOverrides: CorrecaoManual[];
}): {
  effectiveKickoffAt: string;
  effectiveStatus: SituacaoPartida;
  needsReview: boolean;
} {
  const kickoffOverride = params.activeOverrides.find(
    (o) => o.isActive && o.entityType === "fixture" && o.fieldName === "kickoff_at"
  );
  const statusOverride = params.activeOverrides.find(
    (o) => o.isActive && o.entityType === "fixture" && o.fieldName === "status"
  );

  const kickoffDrifted =
    Boolean(kickoffOverride) &&
    !isSameInstant(params.incomingSyncedKickoffAt, params.previousSyncedKickoffAt);
  const statusDrifted =
    Boolean(statusOverride) &&
    params.incomingSyncedStatus !== params.previousSyncedStatus;

  return {
    effectiveKickoffAt: kickoffOverride
      ? new Date(kickoffOverride.overrideValue).toISOString()
      : params.incomingSyncedKickoffAt,
    effectiveStatus: statusOverride
      ? (statusOverride.overrideValue as SituacaoPartida)
      : params.incomingSyncedStatus,
    needsReview: kickoffDrifted || statusDrifted,
  };
}

/**
 * Returns matches sorted chronologically by effectiveKickoffAt.
 */
export function sortMatchesByKickoff(matches: Partida[]): Partida[] {
  return [...matches].sort(
    (a, b) =>
      new Date(a.effectiveKickoffAt).getTime() -
      new Date(b.effectiveKickoffAt).getTime()
  );
}

/**
 * Picks the hero "next match" to highlight: prefers the earliest scheduled match not yet started,
 * falling back to a currently live match, or the first match of the day.
 */
export function pickNextHighlightMatch(
  matches: Partida[],
  now: Date = new Date()
): Partida | null {
  if (matches.length === 0) return null;

  const sorted = sortMatchesByKickoff(matches);

  const upcoming = sorted.find(
    (m) =>
      m.effectiveStatus === "scheduled" &&
      new Date(m.effectiveKickoffAt).getTime() > now.getTime()
  );
  if (upcoming) return upcoming;

  const live = sorted.find((m) => m.effectiveStatus === "live");
  if (live) return live;

  return sorted[0];
}

/**
 * Groups matches chronologically by Brasília HH:mm kickoff slot and computes the gap in minutes
 * from the previous slot for the marathon timeline view.
 */
export function buildTimelineSlots(matches: Partida[]): SlotTimeline[] {
  const sorted = sortMatchesByKickoff(matches);

  const slots: SlotTimeline[] = [];
  for (const match of sorted) {
    const dateKey = getBrasiliaDateKey(new Date(match.effectiveKickoffAt));
    const timeLabel = formatBrasiliaTime(match.effectiveKickoffAt);
    const existing = slots.find(
      (s) =>
        getBrasiliaDateKey(new Date(s.kickoffAt)) === dateKey &&
        s.timeLabel === timeLabel
    );
    if (existing) {
      existing.matches.push(match);
    } else {
      const prev = slots[slots.length - 1];
      const minutesSincePreviousSlot = prev
        ? Math.round(
            (new Date(match.effectiveKickoffAt).getTime() -
              new Date(prev.kickoffAt).getTime()) /
              (60 * 1000)
          )
        : null;
      slots.push({
        timeLabel,
        kickoffAt: match.effectiveKickoffAt,
        minutesSincePreviousSlot,
        matches: [match],
      });
    }
  }

  return slots;
}

/**
 * Formats a gap in minutes into a friendly Portuguese label (e.g., "2h de intervalo", "45 min depois").
 */
export function formatGapLabel(minutes: number): string {
  if (minutes <= 0) return "No mesmo horário";
  const hours = Math.floor(minutes / 60);
  const mins = minutes % 60;
  if (hours > 0 && mins > 0) return `${hours}h${String(mins).padStart(2, "0")} depois`;
  if (hours > 0) return `${hours}h depois`;
  return `${mins} min depois`;
}

/**
 * Builds schema.org SportsEvent JSON-LD for a single match page.
 */
export function buildSingleMatchJsonLd(match: Partida, siteUrl: string) {
  const baseUrl = siteUrl.replace(/\/$/, "");
  const primary = getPrimaryBroadcast(match.broadcasts);
  const startDate = formatBrasiliaIso(match.effectiveKickoffAt);
  const endDate = formatBrasiliaIso(
    new Date(
      new Date(match.effectiveKickoffAt).getTime() +
        MATCH_FINISH_THRESHOLD_MINUTES * 60_000
    ).toISOString()
  );
  const eventStatus =
    match.effectiveStatus === "cancelled"
      ? "https://schema.org/EventCancelled"
      : match.effectiveStatus === "postponed"
        ? "https://schema.org/EventPostponed"
        : "https://schema.org/EventScheduled";

  const homeTeam = { "@type": "SportsTeam" as const, name: match.homeTeam.name };
  const awayTeam = { "@type": "SportsTeam" as const, name: match.awayTeam.name };

  return {
    "@context": "https://schema.org",
    "@type": "SportsEvent" as const,
    name: `${match.homeTeam.name} x ${match.awayTeam.name}`,
    startDate,
    endDate,
    eventStatus,
    sport: "Soccer",
    url: `${baseUrl}/jogos/${match.slug}`,
    homeTeam,
    awayTeam,
    competitor: [homeTeam, awayTeam],
    ...(match.venueName
      ? {
          location: {
            "@type": "Place",
            name: match.venueName,
          },
        }
      : {}),
    ...(primary?.status === "confirmed" && (primary.channelName || primary.platform)
      ? {
          broadcastOfEvent: {
            "@type": "BroadcastEvent",
            name:
              primary.channelName ??
              getPlatformDisplay(primary.platform!).fullLabel,
            isLiveBroadcast: true,
          },
        }
      : {}),
  };
}

/**
 * Builds schema.org WebSite JSON-LD for the homepage.
 */
export function buildWebSiteJsonLd(siteUrl: string) {
  const baseUrl = siteUrl.replace(/\/$/, "");
  return {
    "@context": "https://schema.org",
    "@type": "WebSite" as const,
    name: "Rodada na Tela",
    url: `${baseUrl}/`,
    inLanguage: "pt-BR",
  };
}

/**
 * Builds schema.org Organization JSON-LD for entity recognition.
 */
export function buildOrganizationJsonLd(siteUrl: string) {
  const baseUrl = siteUrl.replace(/\/$/, "");
  return {
    "@context": "https://schema.org",
    "@type": "Organization" as const,
    name: "Rodada na Tela",
    url: `${baseUrl}/`,
    logo: `${baseUrl}/icon-512.png`,
    description:
      "Agenda brasileira de futebol em horário de Brasília com informações oficiais de onde assistir cada partida ao vivo no Brasil.",
  };
}

/**
 * Builds schema.org BreadcrumbList JSON-LD for internal pages.
 */
export function buildBreadcrumbJsonLd(
  items: Array<{ name: string; path: string }>,
  siteUrl: string
) {
  const baseUrl = siteUrl.replace(/\/$/, "");
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList" as const,
    itemListElement: items.map((item, index) => ({
      "@type": "ListItem" as const,
      position: index + 1,
      name: item.name,
      item: item.path === "/" ? `${baseUrl}/` : `${baseUrl}${item.path}`,
    })),
  };
}

/**
 * Builds schema.org ItemList of SportsEvent JSON-LD for SEO on schedule pages.
 */
export function buildSportsEventJsonLd(
  matches: Partida[],
  siteUrl: string,
  listName: string = "Jogos de Hoje — Rodada na Tela"
) {
  return {
    "@context": "https://schema.org",
    "@type": "ItemList",
    name: listName,
    itemListElement: matches.map((match, index) => {
      const event = buildSingleMatchJsonLd(match, siteUrl);
      const { "@context": _ctx, ...itemWithoutContext } = event;
      void _ctx;
      return {
        "@type": "ListItem",
        position: index + 1,
        item: itemWithoutContext,
      };
    }),
  };
}
