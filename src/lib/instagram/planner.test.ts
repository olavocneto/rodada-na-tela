import { describe, expect, it } from "vitest";
import type { Partida, Transmissao } from "../domain/types";
import {
  buildInstagramCaption,
  buildInstagramPublishPlan,
  formatMatchBroadcastsForCard,
  isValidDateKeyBrt,
  MATCHES_PER_FEED_SLIDE,
  MATCHES_PER_STORY_SLIDE,
  MAX_FEED_SLIDES,
  MAX_INSTAGRAM_CAPTION_LENGTH,
  MAX_STORY_SLIDES,
  selectMatchesForInstagram,
} from "./planner";

function makeMatch(
  index: number,
  overrides: Partial<Partida> & { broadcasts?: Transmissao[] } = {}
): Partida {
  const hour = 10 + (index % 12);
  const minute = (index * 5) % 60;
  const hh = String(hour).padStart(2, "0");
  const mm = String(minute).padStart(2, "0");

  return {
    id: `match-${index}`,
    apiFootballFixtureId: 1000 + index,
    slug: `time-a-${index}-x-time-b-${index}`,
    competition: {
      id: "comp-1",
      slug: "brasileirao",
      name: "Brasileirão Série A",
      shortName: "Brasileirão",
      country: "Brazil",
      defaultPlatform: "tv_aberta",
      defaultChannelName: "Globo",
    },
    homeTeam: {
      id: `home-${index}`,
      slug: `time-a-${index}`,
      name: `Clube A ${index}`,
      shortName: `CA${index}`,
    },
    awayTeam: {
      id: `away-${index}`,
      slug: `time-b-${index}`,
      name: `Clube B ${index}`,
      shortName: `CB${index}`,
    },
    roundName: "Rodada 10",
    venueName: "Maracanã",
    syncedKickoffAt: `2026-12-19T${hh}:${mm}:00-03:00`,
    syncedStatus: "scheduled",
    effectiveKickoffAt: `2026-12-19T${hh}:${mm}:00-03:00`,
    effectiveStatus: "scheduled",
    homeScore: null,
    awayScore: null,
    needsReview: false,
    lastSyncedAt: "2026-12-19T09:00:00Z",
    broadcasts: [
      {
        id: `b-${index}`,
        status: "confirmed",
        platform: index % 2 === 0 ? "tv_aberta" : "ppv",
        channelName: index % 2 === 0 ? "Globo" : "Premiere",
        regionCode: "BR",
        isManualOverride: false,
        verifiedAt: "2026-12-19T09:15:00Z",
      },
    ],
    ...overrides,
  };
}

describe("instagram planner", () => {
  it("validates YYYY-MM-DD date keys strictly", () => {
    expect(isValidDateKeyBrt("2026-12-19")).toBe(true);
    expect(isValidDateKeyBrt("2026-02-30")).toBe(false);
    expect(isValidDateKeyBrt("19-12-2026")).toBe(false);
    expect(isValidDateKeyBrt("")).toBe(false);
  });

  it("filters only matches with confirmed broadcasts and excludes cancelled/postponed", () => {
    const confirmedLate = makeMatch(1, {
      effectiveKickoffAt: "2026-12-19T21:00:00-03:00",
    });
    const confirmedEarly = makeMatch(2, {
      effectiveKickoffAt: "2026-12-19T16:00:00-03:00",
    });
    const unconfirmed = makeMatch(3, {
      broadcasts: [
        {
          id: "b-unconf",
          status: "unconfirmed",
          platform: null,
          channelName: null,
          regionCode: "BR",
          isManualOverride: false,
          verifiedAt: null,
        },
      ],
    });
    const cancelled = makeMatch(4, { effectiveStatus: "cancelled" });
    const postponed = makeMatch(5, { effectiveStatus: "postponed" });

    const selected = selectMatchesForInstagram([
      confirmedLate,
      unconfirmed,
      cancelled,
      postponed,
      confirmedEarly,
    ]);

    expect(selected.map((m) => m.id)).toEqual(["match-2", "match-1"]);
  });

  it("prioritizes free channels and deduplicates broadcast pills", () => {
    const pills = formatMatchBroadcastsForCard([
      {
        id: "1",
        status: "confirmed",
        platform: "ppv",
        channelName: "Premiere",
        regionCode: "BR",
        isManualOverride: false,
        verifiedAt: null,
      },
      {
        id: "2",
        status: "confirmed",
        platform: "youtube",
        channelName: "CazéTV",
        regionCode: "BR",
        isManualOverride: false,
        verifiedAt: null,
      },
      {
        id: "3",
        status: "confirmed",
        platform: "ppv",
        channelName: "premiere",
        regionCode: "BR",
        isManualOverride: false,
        verifiedAt: null,
      },
    ]);

    expect(pills).toHaveLength(2);
    expect(pills[0]).toMatchObject({
      label: "CazéTV · Grátis",
      isFree: true,
    });
    expect(pills[1]).toMatchObject({
      label: "Premiere",
      isFree: false,
    });
  });

  it("returns feedMode='none' when there are zero eligible matches", () => {
    const plan = buildInstagramPublishPlan({
      dateKeyBrt: "2026-12-19",
      dateLabelPtBr: "sábado, 19 de dezembro",
      matches: [],
    });

    expect(plan.feedMode).toBe("none");
    expect(plan.feedSlides).toHaveLength(0);
    expect(plan.storySlides).toHaveLength(0);
    expect(plan.caption).toBe("");
  });

  it("uses single image post for 1..5 matches and carousel for 6+ matches", () => {
    const smallPlan = buildInstagramPublishPlan({
      dateKeyBrt: "2026-12-19",
      dateLabelPtBr: "sábado, 19 de dezembro",
      matches: Array.from({ length: 4 }, (_, i) => makeMatch(i)),
    });

    expect(smallPlan.feedMode).toBe("single");
    expect(smallPlan.feedSlides).toHaveLength(1);
    expect(smallPlan.storySlides).toHaveLength(1);

    const mediumPlan = buildInstagramPublishPlan({
      dateKeyBrt: "2026-12-19",
      dateLabelPtBr: "sábado, 19 de dezembro",
      matches: Array.from({ length: 13 }, (_, i) => makeMatch(i)),
    });

    expect(mediumPlan.feedMode).toBe("carousel");
    expect(mediumPlan.feedSlides).toHaveLength(3); // 5 + 5 + 3
    expect(mediumPlan.feedSlides[2].matches).toHaveLength(3);
    expect(mediumPlan.storySlides).toHaveLength(3); // 6 + 6 + 1
    expect(mediumPlan.storySlides[2].matches).toHaveLength(1);
  });

  it("caps feed slides at 10 and story slides at 8 with overflow counters", () => {
    const matches = Array.from({ length: 55 }, (_, i) => makeMatch(i));
    const plan = buildInstagramPublishPlan({
      dateKeyBrt: "2026-12-19",
      dateLabelPtBr: "sábado, 19 de dezembro",
      matches,
    });

    expect(plan.feedSlides).toHaveLength(MAX_FEED_SLIDES);
    const lastFeed = plan.feedSlides[MAX_FEED_SLIDES - 1];
    expect(lastFeed.matches).toHaveLength(MATCHES_PER_FEED_SLIDE - 1);
    expect(lastFeed.overflowCount).toBe(
      55 - (MAX_FEED_SLIDES * MATCHES_PER_FEED_SLIDE - 1)
    );

    expect(plan.storySlides).toHaveLength(MAX_STORY_SLIDES);
    const lastStory = plan.storySlides[MAX_STORY_SLIDES - 1];
    expect(lastStory.matches).toHaveLength(MATCHES_PER_STORY_SLIDE - 1);
    expect(lastStory.overflowCount).toBe(
      55 - (MAX_STORY_SLIDES * MATCHES_PER_STORY_SLIDE - 1)
    );
  });

  it("builds structured caption respecting Instagram 2200-char limit", () => {
    const matches = Array.from({ length: 45 }, (_, i) =>
      makeMatch(i, {
        homeTeam: {
          id: `h-${i}`,
          slug: `h-${i}`,
          name: `Associação Atlética Internacional de Futebol ${i}`,
          shortName: `AAIF${i}`,
        },
        awayTeam: {
          id: `a-${i}`,
          slug: `a-${i}`,
          name: `Sport Club Metropolitano dos Campeões ${i}`,
          shortName: `SCMC${i}`,
        },
      })
    );

    const caption = buildInstagramCaption({
      dateLabelPtBr: "sábado, 19 de dezembro",
      matches,
      feedSlideCount: 9,
    });

    expect(caption.length).toBeLessThanOrEqual(MAX_INSTAGRAM_CAPTION_LENGTH);
    expect(caption).toContain("⚽ JOGOS DE HOJE — Sábado, 19 de dezembro");
    expect(caption).toContain("Arraste para o lado");
    expect(caption).toContain("e mais");
    expect(caption).toContain("#JogosDeHoje");
    expect(caption).toContain("#Brasileirao");
  });
});
