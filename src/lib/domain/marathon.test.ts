import { describe, expect, it } from "vitest";
import { createSeedMatchesForDate } from "@/lib/data/seed-fixtures";
import { buildMarathonSequence, filterMarathonByMode } from "./marathon";

describe("Marathon sequence, gaps, overlaps & suggestions (#4)", () => {
  it("computes free intervals and overlaps between consecutive marked matches", () => {
    // 2026-12-05 (Saturday) seed matches:
    // [0] 13:30 (ends ~15:25)
    // [1] 15:30 (5 min gap after 15:25)
    // [2] 17:00 (overlaps 15:30–17:25 by 25 min!)
    // [4] 21:30 (2h35 free after 18:55)
    const saturdayMatches = createSeedMatchesForDate("2026-12-05");
    const marked = [saturdayMatches[0], saturdayMatches[2], saturdayMatches[4]];

    const sequence = buildMarathonSequence(marked, saturdayMatches);

    expect(sequence).toHaveLength(3);
    expect(sequence[0].transitionFromPrevious).toBeNull();

    // 13:30 + 115m = 15:25 -> 17:00 = 95 min free
    expect(sequence[1].transitionFromPrevious).toMatchObject({
      type: "gap",
      minutes: 95,
    });
    // 15:30 match starts inside [15:25, 17:00] window -> suggested!
    expect(
      sequence[1].transitionFromPrevious?.suggestions.some(
        (m) => m.id === saturdayMatches[1].id
      )
    ).toBe(true);

    // 17:00 + 115m = 18:55 -> 21:30 = 155 min free
    expect(sequence[2].transitionFromPrevious).toMatchObject({
      type: "gap",
      minutes: 155,
    });

    // Now test overlap: 15:30 (ends 17:25) followed by 17:00 -> 25 min overlap
    const overlapSeq = buildMarathonSequence(
      [saturdayMatches[1], saturdayMatches[2]],
      saturdayMatches
    );
    expect(overlapSeq[1].transitionFromPrevious).toMatchObject({
      type: "overlap",
      minutes: 25,
      suggestions: [],
    });
  });

  it("filters marked matches by Meu sábado and Meu domingo in Brasília", () => {
    const friday = new Date("2026-12-04T15:00:00.000Z");
    const satMatches = createSeedMatchesForDate("2026-12-05");
    const sunMatches = createSeedMatchesForDate("2026-12-06");
    const all = [satMatches[0], sunMatches[1]];

    expect(filterMarathonByMode(all, "all", friday)).toHaveLength(2);
    expect(filterMarathonByMode(all, "saturday", friday)).toEqual([
      satMatches[0],
    ]);
    expect(filterMarathonByMode(all, "sunday", friday)).toEqual([
      sunMatches[1],
    ]);
  });
});
