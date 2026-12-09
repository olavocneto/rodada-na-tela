import { describe, expect, it } from "vitest";
import {
  buildStoryDateSubtitle,
  formatStoryChannelLabel,
  getMarathonModeTitle,
} from "./marathon-story";
import type { Partida, Transmissao } from "./types";

function makeMatch(kickoffIso: string): Partida {
  return {
    id: "m1",
    apiFootballFixtureId: null,
    slug: "time-a-x-time-b",
    competition: {
      id: "c1",
      slug: "brasileirao",
      name: "Brasileirão Série A",
      shortName: "Brasileirão",
      country: "Brasil",
      defaultPlatform: null,
      defaultChannelName: null,
    },
    homeTeam: { id: "t1", slug: "time-a", name: "Time A", shortName: "TIA" },
    awayTeam: { id: "t2", slug: "time-b", name: "Time B", shortName: "TIB" },
    roundName: null,
    venueName: null,
    syncedKickoffAt: kickoffIso,
    syncedStatus: "scheduled",
    effectiveKickoffAt: kickoffIso,
    effectiveStatus: "scheduled",
    homeScore: null,
    awayScore: null,
    needsReview: false,
    lastSyncedAt: null,
    broadcasts: [],
  };
}

describe("marathon-story helpers", () => {
  it("returns localized titles for each marathon mode", () => {
    expect(getMarathonModeTitle("all")).toBe("Minha Maratona");
    expect(getMarathonModeTitle("saturday")).toBe("Meu Sábado");
    expect(getMarathonModeTitle("sunday")).toBe("Meu Domingo");
  });

  it("formats channel labels including free indicator", () => {
    const yt: Transmissao = {
      id: "b1",
      status: "confirmed",
      platform: "youtube",
      channelName: "CazéTV",
      regionCode: "BR",
      isManualOverride: false,
      verifiedAt: null,
    };
    expect(formatStoryChannelLabel(yt)).toEqual({
      text: "CazéTV · Grátis",
      isFree: true,
      isConfirmed: true,
    });

    const disney: Transmissao = {
      id: "b2",
      status: "confirmed",
      platform: "disney_plus",
      channelName: "Disney+",
      regionCode: "BR",
      isManualOverride: false,
      verifiedAt: null,
    };
    expect(formatStoryChannelLabel(disney)).toEqual({
      text: "Disney+",
      isFree: false,
      isConfirmed: true,
    });

    expect(formatStoryChannelLabel(null).isConfirmed).toBe(false);
  });

  it("builds date range subtitle in Brasília timezone", () => {
    const m1 = makeMatch("2026-12-12T19:00:00Z");
    const m2 = makeMatch("2026-12-12T22:00:00Z");
    const m3 = makeMatch("2026-12-13T19:00:00Z");

    expect(buildStoryDateSubtitle([m1], "America/Sao_Paulo")).toBe(
      "1 partida · 12/12"
    );
    expect(buildStoryDateSubtitle([m1, m2], "America/Sao_Paulo")).toBe(
      "2 partidas · 12/12"
    );
    expect(buildStoryDateSubtitle([m1, m3], "America/Sao_Paulo")).toBe(
      "2 partidas · 12/12 a 13/12"
    );
  });
});
