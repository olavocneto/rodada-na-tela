import { describe, expect, it } from "vitest";
import { filterPendingReviewFixtures, getPendingReviewCount } from "./review";
import type { SupabaseClient } from "@supabase/supabase-js";

describe("filterPendingReviewFixtures", () => {
  const now = new Date("2026-12-08T22:00:00.000Z");

  it("removes fixtures whose effectiveStatus is finished or kickoff + 120 min has elapsed", () => {
    const items = [
      {
        id: "upcoming",
        effectiveStatus: "scheduled" as const,
        effectiveKickoffAt: "2026-12-08T23:00:00.000Z",
      },
      {
        id: "already-elapsed",
        effectiveStatus: "scheduled" as const,
        effectiveKickoffAt: "2026-12-08T19:30:00.000Z",
      },
      {
        id: "explicit-finished",
        effectiveStatus: "finished" as const,
        effectiveKickoffAt: "2026-12-08T23:00:00.000Z",
      },
      {
        id: "postponed-past",
        effectiveStatus: "postponed" as const,
        effectiveKickoffAt: "2026-12-08T18:00:00.000Z",
      },
      {
        id: "cancelled-past",
        effectiveStatus: "cancelled" as const,
        effectiveKickoffAt: "2026-12-08T18:00:00.000Z",
      },
    ];

    const result = filterPendingReviewFixtures(items, now);
    expect(result.map((i) => i.id)).toEqual([
      "upcoming",
      "postponed-past",
      "cancelled-past",
    ]);
  });
});

describe("getPendingReviewCount", () => {
  it("counts only non-finished review fixtures", async () => {
    const mockSupabase = {
      from: () => ({
        select: () => ({
          eq: () => ({
            neq: async () => ({
              data: [
                {
                  effective_status: "scheduled",
                  effective_kickoff_at: "2026-12-08T23:00:00.000Z",
                },
                {
                  effective_status: "scheduled",
                  effective_kickoff_at: "2026-12-08T19:00:00.000Z",
                },
              ],
            }),
          }),
        }),
      }),
    } as unknown as SupabaseClient;

    const count = await getPendingReviewCount(
      mockSupabase,
      new Date("2026-12-08T22:00:00.000Z")
    );
    expect(count).toBe(1);
  });
});
