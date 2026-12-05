import { describe, expect, it } from "vitest";
import {
  searchBroadcastsWithGemini,
  type GeminiBatchFixture,
  type GeminiClientLike,
  type GeminiRawSnapshot,
} from "./gemini-broadcasts";

const SAMPLE_BATCH: GeminiBatchFixture[] = [
  {
    fixtureId: "fix-1",
    homeTeamName: "Flamengo",
    awayTeamName: "Palmeiras",
    competitionName: "Brasileirão Série A",
    kickoffAtUtc: "2026-12-06T19:00:00.000Z",
    kickoffDateBrt: "2026-12-06",
    kickoffTimeBrt: "16:00",
  },
  {
    fixtureId: "fix-2",
    homeTeamName: "Corinthians",
    awayTeamName: "São Paulo",
    competitionName: "Brasileirão Série A",
    kickoffAtUtc: "2026-12-06T21:30:00.000Z",
    kickoffDateBrt: "2026-12-06",
    kickoffTimeBrt: "18:30",
  },
];

describe("searchBroadcastsWithGemini", () => {
  it("parses valid grounded JSON, deduplicates channels, and attaches groundingChunks", async () => {
    const mockClient: GeminiClientLike = {
      models: {
        generateContent: async (params) => {
          expect(params.config?.tools).toEqual([{ googleSearch: {} }]);
          expect(params.contents).toContain("fix-1");
          expect(params.contents).toContain("Flamengo x Palmeiras");

          return {
            text: JSON.stringify({
              matches: [
                {
                  fixtureId: "fix-1",
                  outcome: "confirmed",
                  confidence: "high",
                  channels: [
                    { platform: "tv_aberta", channelName: "Globo" },
                    { platform: "ppv", channelName: "Premiere" },
                    { platform: "ppv", channelName: "Premiere" },
                  ],
                },
                {
                  fixtureId: "fix-2",
                  outcome: "no_brazil_broadcast",
                  confidence: "high",
                  channels: [],
                },
                {
                  fixtureId: "unknown-id-should-be-ignored",
                  outcome: "confirmed",
                  confidence: "high",
                  channels: [{ platform: "youtube", channelName: "CazéTV" }],
                },
              ],
            }),
            candidates: [
              {
                groundingMetadata: {
                  groundingChunks: [
                    {
                      web: {
                        uri: "https://ge.globo.com/agenda",
                        title: "Onde assistir Brasileirão",
                      },
                    },
                    {
                      web: {
                        uri: "https://ge.globo.com/agenda",
                        title: "Duplicate URL",
                      },
                    },
                  ],
                },
              },
            ],
          };
        },
      },
    };

    const results = await searchBroadcastsWithGemini(SAMPLE_BATCH, {
      client: mockClient,
      model: "gemini-2.5-flash",
    });

    expect(results).toHaveLength(2);
    expect(results[0]).toEqual({
      fixtureId: "fix-1",
      outcome: "confirmed",
      confidence: "high",
      channels: [
        { platform: "tv_aberta", channelName: "Globo" },
        { platform: "ppv", channelName: "Premiere" },
      ],
      sourceUrls: [
        {
          url: "https://ge.globo.com/agenda",
          title: "Onde assistir Brasileirão",
        },
      ],
    });
    expect(results[1]).toEqual({
      fixtureId: "fix-2",
      outcome: "no_brazil_broadcast",
      confidence: "high",
      channels: [],
      sourceUrls: [
        {
          url: "https://ge.globo.com/agenda",
          title: "Onde assistir Brasileirão",
        },
      ],
    });
  });

  it("downgrades high confidence to medium when groundingChunks are empty and handles invalid platforms/missing fixtures", async () => {
    const mockClient: GeminiClientLike = {
      models: {
        generateContent: async () => ({
          text: [
            "```json",
            JSON.stringify({
              matches: [
                {
                  fixtureId: "fix-1",
                  outcome: "confirmed",
                  confidence: "high",
                  channels: [
                    { platform: "invalid_platform", channelName: "Foo" },
                    { platform: "youtube", channelName: "CazéTV" },
                  ],
                },
              ],
            }),
            "```",
          ].join("\n"),
          candidates: [{ groundingMetadata: { groundingChunks: [] } }],
        }),
      },
    };

    const results = await searchBroadcastsWithGemini(SAMPLE_BATCH, {
      client: mockClient,
    });

    expect(results[0]).toEqual({
      fixtureId: "fix-1",
      outcome: "confirmed",
      confidence: "medium",
      channels: [{ platform: "youtube", channelName: "CazéTV" }],
      sourceUrls: [],
    });
    expect(results[1]).toEqual({
      fixtureId: "fix-2",
      outcome: "unconfirmed",
      confidence: "low",
      channels: [],
      sourceUrls: [],
    });
  });

  it("emits raw request and response snapshot for auditing", async () => {
    const snapshots: GeminiRawSnapshot[] = [];
    const mockClient: GeminiClientLike = {
      models: {
        generateContent: async () => ({
          text: JSON.stringify({
            matches: [
              {
                fixtureId: "fix-1",
                outcome: "unconfirmed",
                confidence: "low",
                channels: [],
              },
            ],
          }),
          candidates: [{ groundingMetadata: { groundingChunks: [] } }],
        }),
      },
    };

    await searchBroadcastsWithGemini(SAMPLE_BATCH.slice(0, 1), {
      client: mockClient,
      model: "gemini-2.5-flash",
      onSnapshot: (snap) => {
        snapshots.push(snap);
      },
    });

    expect(snapshots).toHaveLength(1);
    expect(snapshots[0].model).toBe("gemini-2.5-flash");
    expect(snapshots[0].fixtureIds).toEqual(["fix-1"]);
    expect(snapshots[0].requestPayload.prompt).toContain("Flamengo x Palmeiras");
    expect(snapshots[0].responsePayload?.text).toContain("unconfirmed");
  });
});
