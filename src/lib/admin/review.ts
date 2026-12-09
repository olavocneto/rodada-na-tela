import type { SupabaseClient } from "@supabase/supabase-js";
import { isMatchFinished } from "@/lib/domain/schedule";
import type { SituacaoPartida } from "@/lib/domain/types";

export interface ReviewQueueFixtureRef {
  effectiveStatus: SituacaoPartida;
  effectiveKickoffAt: string;
}

/**
 * Excludes matches that have already occurred from the admin review queue.
 */
export function filterPendingReviewFixtures<T extends ReviewQueueFixtureRef>(
  items: T[],
  now: Date = new Date()
): T[] {
  return items.filter((item) => !isMatchFinished(item, now));
}

/**
 * Counts fixtures currently awaiting admin review, excluding matches that have already occurred.
 */
export async function getPendingReviewCount(
  supabase: SupabaseClient,
  now: Date = new Date()
): Promise<number> {
  const { data } = await supabase
    .from("fixtures")
    .select("effective_kickoff_at, effective_status")
    .eq("needs_review", true)
    .neq("effective_status", "finished");

  if (!data) return 0;

  return filterPendingReviewFixtures(
    data.map((row) => ({
      effectiveStatus: row.effective_status as SituacaoPartida,
      effectiveKickoffAt: row.effective_kickoff_at as string,
    })),
    now
  ).length;
}
