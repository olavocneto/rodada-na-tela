import { describe, expect, it } from "vitest";
import { createSeedMatchesForDate } from "@/lib/data/seed-fixtures";
import {
  filterMatchesByChannel,
  getChannelForBroadcast,
} from "./channels";
import type { Partida, Transmissao } from "./types";

function makeMatchWithBroadcast(
  base: Partida,
  broadcast: Partial<Transmissao>
): Partida {
  return {
    ...base,
    broadcasts: [
      {
        id: "b-test",
        status: "confirmed",
        platform: "tv_fechada",
        channelName: null,
        regionCode: "BR",
        isManualOverride: false,
        verifiedAt: null,
        ...broadcast,
      },
    ],
  };
}

describe("Channel matching & filtering", () => {
  const baseMatch = createSeedMatchesForDate("2026-12-10")[0];

  it("matches CazéTV, Globo (without Globoplay), SporTV, Premiere, Prime Video, and ESPN", () => {
    const matches: Partida[] = [
      makeMatchWithBroadcast(
        { ...baseMatch, id: "m-caze" },
        { platform: "youtube", channelName: "CazéTV" }
      ),
      makeMatchWithBroadcast(
        { ...baseMatch, id: "m-globo" },
        { platform: "tv_aberta", channelName: "TV Globo" }
      ),
      makeMatchWithBroadcast(
        { ...baseMatch, id: "m-globoplay" },
        { platform: "streaming_pago", channelName: "Globoplay" }
      ),
      makeMatchWithBroadcast(
        { ...baseMatch, id: "m-sportv" },
        { platform: "tv_fechada", channelName: "SporTV 2" }
      ),
      makeMatchWithBroadcast(
        { ...baseMatch, id: "m-premiere" },
        { platform: "ppv", channelName: "Premiere" }
      ),
      makeMatchWithBroadcast(
        { ...baseMatch, id: "m-prime" },
        { platform: "streaming_pago", channelName: "Prime Video" }
      ),
      makeMatchWithBroadcast(
        { ...baseMatch, id: "m-espn" },
        { platform: "disney_plus", channelName: "ESPN / Disney+" }
      ),
    ];

    expect(filterMatchesByChannel(matches, "cazetv").map((m) => m.id)).toEqual([
      "m-caze",
    ]);
    expect(filterMatchesByChannel(matches, "globo").map((m) => m.id)).toEqual([
      "m-globo",
    ]);
    expect(filterMatchesByChannel(matches, "sportv").map((m) => m.id)).toEqual([
      "m-sportv",
    ]);
    expect(filterMatchesByChannel(matches, "premiere").map((m) => m.id)).toEqual([
      "m-premiere",
    ]);
    expect(
      filterMatchesByChannel(matches, "prime-video").map((m) => m.id)
    ).toEqual(["m-prime"]);
    expect(filterMatchesByChannel(matches, "espn").map((m) => m.id)).toEqual([
      "m-espn",
    ]);
    expect(filterMatchesByChannel(matches, "youtube").map((m) => m.id)).toEqual([
      "m-caze",
    ]);
    expect(
      filterMatchesByChannel(matches, "disney-plus").map((m) => m.id)
    ).toEqual(["m-espn"]);
  });

  it("resolves specific channel page before generic platform page", () => {
    const caze = getChannelForBroadcast({
      id: "1",
      status: "confirmed",
      platform: "youtube",
      channelName: "CazéTV",
      regionCode: "BR",
      isManualOverride: false,
      verifiedAt: null,
    });
    expect(caze?.path).toBe("/jogos-na-cazetv");

    const goat = getChannelForBroadcast({
      id: "2",
      status: "confirmed",
      platform: "youtube",
      channelName: "Canal GOAT",
      regionCode: "BR",
      isManualOverride: false,
      verifiedAt: null,
    });
    expect(goat?.path).toBe("/jogos-no-youtube");
  });
});
