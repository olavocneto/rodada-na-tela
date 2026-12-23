import {
  formatBrasiliaTime,
  getPlatformDisplay,
} from "../domain/schedule";
import type { Partida, Plataforma, Transmissao } from "../domain/types";

export const FEED_WIDTH = 1080;
export const FEED_HEIGHT = 1350;
export const STORY_WIDTH = 1080;
export const STORY_HEIGHT = 1920;

export const MATCHES_PER_FEED_SLIDE = 5;
export const MAX_FEED_SLIDES = 10;

export const MATCHES_PER_STORY_SLIDE = 6;
export const MAX_STORY_SLIDES = 8;

export const MAX_INSTAGRAM_CAPTION_LENGTH = 2200;

export type InstagramSlideVariant = "feed" | "story";
export type InstagramFeedMode = "none" | "single" | "carousel";

export interface InstagramBroadcastPill {
  label: string;
  platform: Plataforma;
  isFree: boolean;
  dotColor: string;
}

export interface InstagramSlideMatch {
  id: string;
  kickoffTimeBrt: string;
  competitionShortName: string;
  homeTeamName: string;
  awayTeamName: string;
  broadcasts: InstagramBroadcastPill[];
  hasFreeBroadcast: boolean;
}

export interface InstagramSlide {
  variant: InstagramSlideVariant;
  slideIndex: number;
  totalSlides: number;
  dateKeyBrt: string;
  dateLabelPtBr: string;
  totalMatches: number;
  matches: InstagramSlideMatch[];
  overflowCount: number;
}

export interface InstagramPublishPlan {
  dateKeyBrt: string;
  dateLabelPtBr: string;
  matches: Partida[];
  feedMode: InstagramFeedMode;
  feedSlides: InstagramSlide[];
  storySlides: InstagramSlide[];
  caption: string;
}

const PLATFORM_DOT_COLORS: Record<Plataforma, string> = {
  youtube: "#DC2626",
  tv_aberta: "#15803D",
  disney_plus: "#1D4ED8",
  tv_fechada: "#475569",
  ppv: "#C2410C",
  streaming_pago: "#6D28D9",
};

const DATE_KEY_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

export function isValidDateKeyBrt(value: string): boolean {
  if (!DATE_KEY_PATTERN.test(value)) return false;
  const parsed = new Date(`${value}T12:00:00-03:00`);
  if (Number.isNaN(parsed.getTime())) return false;
  const [y, m, d] = value.split("-").map(Number);
  return (
    parsed.getUTCFullYear() === y &&
    parsed.getUTCMonth() + 1 === m &&
    parsed.getUTCDate() === d
  );
}

export function capitalizePtBr(text: string): string {
  if (!text) return text;
  return text.charAt(0).toUpperCase() + text.slice(1);
}

/**
 * Selects only non-cancelled/non-postponed matches that have at least one
 * confirmed broadcast in Brazil, sorted chronologically by kickoff time.
 */
export function selectMatchesForInstagram(matches: Partida[]): Partida[] {
  return matches
    .filter((match) => {
      if (
        match.effectiveStatus === "cancelled" ||
        match.effectiveStatus === "postponed"
      ) {
        return false;
      }
      return match.broadcasts.some((b) => b.status === "confirmed");
    })
    .sort((a, b) => {
      const timeDiff =
        new Date(a.effectiveKickoffAt).getTime() -
        new Date(b.effectiveKickoffAt).getTime();
      if (timeDiff !== 0) return timeDiff;
      const compDiff = a.competition.shortName.localeCompare(
        b.competition.shortName,
        "pt-BR"
      );
      if (compDiff !== 0) return compDiff;
      return a.homeTeam.name.localeCompare(b.homeTeam.name, "pt-BR");
    });
}

export function formatMatchBroadcastsForCard(
  broadcasts: Transmissao[]
): InstagramBroadcastPill[] {
  const confirmed = broadcasts.filter((b) => b.status === "confirmed");
  const pills: InstagramBroadcastPill[] = [];
  const seenLabels = new Set<string>();

  for (const broadcast of confirmed) {
    const platform: Plataforma = broadcast.platform ?? "streaming_pago";
    const display = getPlatformDisplay(platform);
    const baseName = (broadcast.channelName || display.name).trim();
    const dedupeKey = baseName.toLowerCase();
    if (seenLabels.has(dedupeKey)) continue;
    seenLabels.add(dedupeKey);

    pills.push({
      label: display.isFree ? `${baseName} · Grátis` : baseName,
      platform,
      isFree: display.isFree,
      dotColor: PLATFORM_DOT_COLORS[platform],
    });
  }

  // Free channels first so they stand out visually on the card
  pills.sort((a, b) => Number(b.isFree) - Number(a.isFree));

  return pills.slice(0, 3);
}

function toSlideMatch(match: Partida): InstagramSlideMatch {
  const broadcasts = formatMatchBroadcastsForCard(match.broadcasts);
  return {
    id: match.id,
    kickoffTimeBrt: formatBrasiliaTime(match.effectiveKickoffAt),
    competitionShortName: match.competition.shortName || match.competition.name,
    homeTeamName: match.homeTeam.name,
    awayTeamName: match.awayTeam.name,
    broadcasts,
    hasFreeBroadcast: broadcasts.some((b) => b.isFree),
  };
}

export function paginateInstagramSlides({
  variant,
  matches,
  dateKeyBrt,
  dateLabelPtBr,
}: {
  variant: InstagramSlideVariant;
  matches: Partida[];
  dateKeyBrt: string;
  dateLabelPtBr: string;
}): InstagramSlide[] {
  if (matches.length === 0) return [];

  const perSlide =
    variant === "feed" ? MATCHES_PER_FEED_SLIDE : MATCHES_PER_STORY_SLIDE;
  const maxSlides = variant === "feed" ? MAX_FEED_SLIDES : MAX_STORY_SLIDES;
  const maxDirectCapacity = perSlide * maxSlides;

  const hasOverflow = matches.length > maxDirectCapacity;
  const visibleLimit = hasOverflow
    ? maxDirectCapacity - 1
    : matches.length;
  const visibleMatches = matches.slice(0, visibleLimit).map(toSlideMatch);
  const overflowCount = matches.length - visibleMatches.length;

  const chunks: InstagramSlideMatch[][] = [];
  for (let i = 0; i < visibleMatches.length; i += perSlide) {
    chunks.push(visibleMatches.slice(i, i + perSlide));
  }

  return chunks.map((chunk, index) => ({
    variant,
    slideIndex: index,
    totalSlides: chunks.length,
    dateKeyBrt,
    dateLabelPtBr,
    totalMatches: matches.length,
    matches: chunk,
    overflowCount: index === chunks.length - 1 ? overflowCount : 0,
  }));
}

function normalizeHashtagToken(text: string): string {
  const ascii = text
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-zA-Z0-9]+/g, " ")
    .trim();

  if (!ascii) return "";

  return ascii
    .split(/\s+/)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase())
    .join("");
}

function buildCompetitionHashtags(matches: Partida[]): string[] {
  const counts = new Map<string, number>();
  for (const match of matches) {
    const token = normalizeHashtagToken(match.competition.shortName);
    if (!token || token.length < 3 || token.length > 26) continue;
    counts.set(token, (counts.get(token) ?? 0) + 1);
  }

  return Array.from(counts.entries())
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .slice(0, 4)
    .map(([token]) => `#${token}`);
}

function formatCaptionChannels(match: Partida): string {
  const pills = formatMatchBroadcastsForCard(match.broadcasts);
  return pills
    .map((pill) => pill.label.replace(/\s*·\s*Grátis$/i, " (Grátis)"))
    .join(", ");
}

export function buildInstagramCaption({
  dateLabelPtBr,
  matches,
  feedSlideCount,
  siteHost = "rodadanatela.com.br",
}: {
  dateLabelPtBr: string;
  matches: Partida[];
  feedSlideCount: number;
  siteHost?: string;
}): string {
  if (matches.length === 0) return "";

  const headerLines = [
    `⚽ JOGOS DE HOJE — ${capitalizePtBr(dateLabelPtBr)}`,
    `${matches.length} ${matches.length === 1 ? "partida" : "partidas"} com transmissão confirmada no Brasil (horários de Brasília).`,
  ];

  if (feedSlideCount > 1) {
    headerLines.push(
      `Arraste para o lado para conferir todos os ${feedSlideCount} cards 👉`
    );
  }

  const header = headerLines.join("\n");

  const baseHashtags = [
    "#JogosDeHoje",
    "#FutebolAoVivo",
    "#OndeAssistir",
    "#RodadaNaTela",
  ];
  const competitionHashtags = buildCompetitionHashtags(matches);
  const allHashtags = Array.from(
    new Set([...baseHashtags, ...competitionHashtags])
  ).join(" ");

  const footer = [
    `📲 Monte sua maratona e receba lembretes antes do apito inicial em ${siteHost}`,
    "",
    allHashtags,
  ].join("\n");

  const matchLines = matches.map((match) => {
    const time = formatBrasiliaTime(match.effectiveKickoffAt);
    const channels = formatCaptionChannels(match);
    return `• ${time} — ${match.homeTeam.name} x ${match.awayTeam.name} (${match.competition.shortName}) | ${channels}`;
  });

  const includedLines: string[] = [];
  for (let i = 0; i < matchLines.length; i++) {
    const remainingAfterThis = matchLines.length - (i + 1);
    const overflowNote =
      remainingAfterThis > 0
        ? `\n... e mais ${remainingAfterThis} ${remainingAfterThis === 1 ? "partida" : "partidas"} em ${siteHost}`
        : "";
    const candidateBody = [...includedLines, matchLines[i]].join("\n");
    const candidateFull = `${header}\n\n${candidateBody}${overflowNote}\n\n${footer}`;

    if (candidateFull.length > MAX_INSTAGRAM_CAPTION_LENGTH) {
      break;
    }
    includedLines.push(matchLines[i]);
  }

  const omittedCount = matchLines.length - includedLines.length;
  const overflowLine =
    omittedCount > 0
      ? `\n... e mais ${omittedCount} ${omittedCount === 1 ? "partida" : "partidas"} em ${siteHost}`
      : "";

  const bodySection =
    includedLines.length > 0
      ? `\n\n${includedLines.join("\n")}${overflowLine}`
      : overflowLine
        ? `\n\n${overflowLine.trimStart()}`
        : "";

  const result = `${header}${bodySection}\n\n${footer}`;
  return result.slice(0, MAX_INSTAGRAM_CAPTION_LENGTH);
}

export function buildInstagramPublishPlan({
  dateKeyBrt,
  dateLabelPtBr,
  matches,
  siteHost = "rodadanatela.com.br",
}: {
  dateKeyBrt: string;
  dateLabelPtBr: string;
  matches: Partida[];
  siteHost?: string;
}): InstagramPublishPlan {
  const selectedMatches = selectMatchesForInstagram(matches);
  const feedSlides = paginateInstagramSlides({
    variant: "feed",
    matches: selectedMatches,
    dateKeyBrt,
    dateLabelPtBr,
  });
  const storySlides = paginateInstagramSlides({
    variant: "story",
    matches: selectedMatches,
    dateKeyBrt,
    dateLabelPtBr,
  });

  const feedMode: InstagramFeedMode =
    feedSlides.length === 0
      ? "none"
      : feedSlides.length === 1
        ? "single"
        : "carousel";

  const caption = buildInstagramCaption({
    dateLabelPtBr,
    matches: selectedMatches,
    feedSlideCount: feedSlides.length,
    siteHost,
  });

  return {
    dateKeyBrt,
    dateLabelPtBr,
    matches: selectedMatches,
    feedMode,
    feedSlides,
    storySlides,
    caption,
  };
}
