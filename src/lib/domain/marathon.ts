import {
  getBrasiliaDateKey,
  getWeekendDateKeys,
  sortMatchesByKickoff,
} from "./schedule";
import type { Partida } from "./types";

export const MATCH_DURATION_MINUTES = 115;

export type MarathonMode = "all" | "saturday" | "sunday";

export interface MarathonTransition {
  type: "gap" | "overlap";
  minutes: number;
  suggestions: Partida[];
}

export interface MarathonItem {
  match: Partida;
  transitionFromPrevious: MarathonTransition | null;
}

export function filterMarathonByMode(
  matches: Partida[],
  mode: MarathonMode,
  now: Date = new Date()
): Partida[] {
  if (mode === "all") return sortMatchesByKickoff(matches);
  const [saturdayKey, sundayKey] = getWeekendDateKeys(now);
  const targetKey = mode === "saturday" ? saturdayKey : sundayKey;

  return sortMatchesByKickoff(
    matches.filter(
      (m) => getBrasiliaDateKey(new Date(m.effectiveKickoffAt)) === targetKey
    )
  );
}

/**
 * Builds the chronological marathon sequence with gap/overlap transitions between consecutive
 * marked matches and suggests unmarked candidate matches that start inside free windows.
 */
export function buildMarathonSequence(
  markedMatches: Partida[],
  candidateMatches: Partida[]
): MarathonItem[] {
  const sortedMarked = sortMatchesByKickoff(markedMatches);
  const markedIds = new Set(sortedMarked.map((m) => m.id));
  const sortedCandidates = sortMatchesByKickoff(
    candidateMatches.filter((m) => !markedIds.has(m.id))
  );

  return sortedMarked.map((match, index) => {
    if (index === 0) {
      return { match, transitionFromPrevious: null };
    }

    const prevMatch = sortedMarked[index - 1];
    const prevEndMs =
      new Date(prevMatch.effectiveKickoffAt).getTime() +
      MATCH_DURATION_MINUTES * 60_000;
    const currStartMs = new Date(match.effectiveKickoffAt).getTime();
    const diffMinutes = Math.round((currStartMs - prevEndMs) / 60_000);

    if (diffMinutes < 0) {
      return {
        match,
        transitionFromPrevious: {
          type: "overlap",
          minutes: Math.abs(diffMinutes),
          suggestions: [],
        },
      };
    }

    const suggestions = sortedCandidates
      .filter((candidate) => {
        if (candidate.effectiveStatus === "cancelled" || candidate.effectiveStatus === "postponed") {
          return false;
        }
        const startMs = new Date(candidate.effectiveKickoffAt).getTime();
        return startMs >= prevEndMs && startMs < currStartMs;
      })
      .slice(0, 3);

    return {
      match,
      transitionFromPrevious: {
        type: "gap",
        minutes: diffMinutes,
        suggestions,
      },
    };
  });
}

export function formatDurationMinutes(minutes: number): string {
  const hours = Math.floor(minutes / 60);
  const mins = minutes % 60;
  if (hours > 0 && mins > 0) return `${hours}h${String(mins).padStart(2, "0")}`;
  if (hours > 0) return `${hours}h`;
  return `${mins} min`;
}
