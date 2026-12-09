import type { MarathonMode } from "./marathon";
import {
  formatLocalShortDate,
  getBroadcastStateLabel,
  getPlatformDisplay,
} from "./schedule";
import type { Partida, Transmissao } from "./types";

export const STORY_WIDTH = 1080;
export const STORY_HEIGHT = 1920;
export const MAX_STORY_MATCHES = 6;

export function getMarathonModeTitle(mode: MarathonMode): string {
  switch (mode) {
    case "saturday":
      return "Meu Sábado";
    case "sunday":
      return "Meu Domingo";
    default:
      return "Minha Maratona";
  }
}

export function formatStoryChannelLabel(broadcast: Transmissao | null): {
  text: string;
  isFree: boolean;
  isConfirmed: boolean;
} {
  if (!broadcast || broadcast.status === "unconfirmed") {
    return {
      text: getBroadcastStateLabel("unconfirmed"),
      isFree: false,
      isConfirmed: false,
    };
  }

  if (broadcast.status === "not_on_supported_platforms") {
    return {
      text: getBroadcastStateLabel("not_on_supported_platforms"),
      isFree: false,
      isConfirmed: false,
    };
  }

  const platform = broadcast.platform ?? "streaming_pago";
  const display = getPlatformDisplay(platform);
  const channelLabel = broadcast.channelName || display.name;

  return {
    text: display.isFree ? `${channelLabel} · Grátis` : channelLabel,
    isFree: display.isFree,
    isConfirmed: true,
  };
}

export function buildStoryDateSubtitle(
  matches: Partida[],
  timeZone?: string
): string {
  const countLabel =
    matches.length === 1 ? "1 partida" : `${matches.length} partidas`;

  if (matches.length === 0) return countLabel;

  const firstDate = formatLocalShortDate(
    matches[0].effectiveKickoffAt,
    timeZone
  );
  const lastDate = formatLocalShortDate(
    matches[matches.length - 1].effectiveKickoffAt,
    timeZone
  );

  const dateRange =
    firstDate === lastDate ? firstDate : `${firstDate} a ${lastDate}`;
  return `${countLabel} · ${dateRange}`;
}
