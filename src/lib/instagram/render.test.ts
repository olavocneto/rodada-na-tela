import sharp from "sharp";
import { describe, expect, it } from "vitest";
import {
  FEED_HEIGHT,
  FEED_WIDTH,
  type InstagramSlide,
  STORY_HEIGHT,
  STORY_WIDTH,
} from "./planner";
import { renderInstagramSlideJpeg } from "./render";

function makeSampleSlide(variant: "feed" | "story"): InstagramSlide {
  return {
    variant,
    slideIndex: 0,
    totalSlides: 2,
    dateKeyBrt: "2026-12-19",
    dateLabelPtBr: "sábado, 19 de dezembro",
    totalMatches: 8,
    overflowCount: 0,
    matches: [
      {
        id: "m1",
        kickoffTimeBrt: "16:00",
        competitionShortName: "Brasileirão",
        homeTeamName: "Flamengo",
        awayTeamName: "Palmeiras",
        hasFreeBroadcast: true,
        broadcasts: [
          {
            label: "Globo · Grátis",
            platform: "tv_aberta",
            isFree: true,
            dotColor: "#15803D",
          },
          {
            label: "Premiere",
            platform: "ppv",
            isFree: false,
            dotColor: "#C2410C",
          },
        ],
      },
      {
        id: "m2",
        kickoffTimeBrt: "18:30",
        competitionShortName: "Champions League",
        homeTeamName: "Real Madrid",
        awayTeamName: "Manchester City",
        hasFreeBroadcast: false,
        broadcasts: [
          {
            label: "TNT / Max",
            platform: "streaming_pago",
            isFree: false,
            dotColor: "#6D28D9",
          },
        ],
      },
    ],
  };
}

describe("instagram slide renderer", () => {
  it("renders a valid 1080x1350 sRGB JPEG for Feed slides", async () => {
    const jpeg = await renderInstagramSlideJpeg(makeSampleSlide("feed"));
    const meta = await sharp(jpeg).metadata();

    expect(meta.format).toBe("jpeg");
    expect(meta.width).toBe(FEED_WIDTH);
    expect(meta.height).toBe(FEED_HEIGHT);
    expect(meta.space).toBe("srgb");
    expect(jpeg.byteLength).toBeGreaterThan(20_000);
    expect(jpeg.byteLength).toBeLessThan(8 * 1024 * 1024);
  });

  it("renders a valid 1080x1920 sRGB JPEG for Story slides", async () => {
    const jpeg = await renderInstagramSlideJpeg(makeSampleSlide("story"));
    const meta = await sharp(jpeg).metadata();

    expect(meta.format).toBe("jpeg");
    expect(meta.width).toBe(STORY_WIDTH);
    expect(meta.height).toBe(STORY_HEIGHT);
    expect(meta.space).toBe("srgb");
    expect(jpeg.byteLength).toBeGreaterThan(20_000);
    expect(jpeg.byteLength).toBeLessThan(8 * 1024 * 1024);
  });
});
