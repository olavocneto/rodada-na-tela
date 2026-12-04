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
 * Returns HH:mm in Brasília timezone.
 */
export function formatBrasiliaTime(isoDate: string): string {
  const formatter = new Intl.DateTimeFormat("pt-BR", {
    timeZone: BRASILIA_TIMEZONE,
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  });
  return formatter.format(new Date(isoDate));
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

export function getPlatformDisplay(platform: Plataforma): {
  name: string;
  accessLabel: string;
  fullLabel: string;
  isFree: boolean;
} {
  if (platform === "youtube") {
    return {
      name: "YouTube",
      accessLabel: "gratuito",
      fullLabel: "YouTube — gratuito",
      isFree: true,
    };
  }
  return {
    name: "Disney+",
    accessLabel: "requer assinatura",
    fullLabel: "Disney+ — requer assinatura",
    isFree: false,
  };
}

export function getBroadcastStateLabel(status: EstadoTransmissao): string {
  switch (status) {
    case "confirmed":
      return "Transmissão confirmada";
    case "unconfirmed":
      return "Transmissão não confirmada";
    case "not_on_supported_platforms":
      return "Fora do YouTube/Disney+";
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
    params.incomingSyncedKickoffAt !== params.previousSyncedKickoffAt;
  const statusDrifted =
    Boolean(statusOverride) &&
    params.incomingSyncedStatus !== params.previousSyncedStatus;

  return {
    effectiveKickoffAt: kickoffOverride
      ? kickoffOverride.overrideValue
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
    const timeLabel = formatBrasiliaTime(match.effectiveKickoffAt);
    const existing = slots.find((s) => s.timeLabel === timeLabel);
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
 * Builds schema.org ItemList of SportsEvent JSON-LD for SEO on today's schedule page.
 */
export function buildSportsEventJsonLd(matches: Partida[], siteUrl: string) {
  const baseUrl = siteUrl.replace(/\/$/, "");
  return {
    "@context": "https://schema.org",
    "@type": "ItemList",
    name: "Jogos de Hoje — Rodada na Tela",
    itemListElement: matches.map((match, index) => {
      const primary = getPrimaryBroadcast(match.broadcasts);
      const eventStatus =
        match.effectiveStatus === "cancelled"
          ? "https://schema.org/EventCancelled"
          : match.effectiveStatus === "postponed"
            ? "https://schema.org/EventPostponed"
            : "https://schema.org/EventScheduled";

      return {
        "@type": "ListItem",
        position: index + 1,
        item: {
          "@type": "SportsEvent",
          name: `${match.homeTeam.name} x ${match.awayTeam.name}`,
          startDate: match.effectiveKickoffAt,
          eventStatus,
          sport: "Soccer",
          url: `${baseUrl}/jogos/${match.slug}`,
          competitor: [
            { "@type": "SportsTeam", name: match.homeTeam.name },
            { "@type": "SportsTeam", name: match.awayTeam.name },
          ],
          ...(match.venueName
            ? {
                location: {
                  "@type": "Place",
                  name: match.venueName,
                },
              }
            : {}),
          ...(primary?.status === "confirmed" && primary.officialUrl
            ? {
                broadcastOfEvent: {
                  "@type": "BroadcastEvent",
                  name: primary.channelName ?? getPlatformDisplay(primary.platform!).fullLabel,
                  isLiveBroadcast: true,
                  url: primary.officialUrl,
                },
              }
            : {}),
        },
      };
    }),
  };
}
