import { describe, expect, it } from "vitest";
import { createInstagramGraphClient } from "./graph-client";

interface RecordedRequest {
  url: string;
  method: string;
  body?: string;
}

function createMockFetch(
  responses: Array<{ status?: number; body: unknown }>
) {
  const recorded: RecordedRequest[] = [];
  let cursor = 0;

  const fetchImpl: typeof fetch = async (input, init) => {
    const url = typeof input === "string" ? input : input.toString();
    recorded.push({
      url,
      method: init?.method ?? "GET",
      body: typeof init?.body === "string" ? init.body : undefined,
    });

    const next = responses[cursor++];
    if (!next) {
      throw new Error(`Unexpected fetch #${cursor} to ${url}`);
    }

    return new Response(JSON.stringify(next.body), {
      status: next.status ?? 200,
      headers: { "Content-Type": "application/json" },
    });
  };

  return { fetchImpl, recorded };
}

describe("instagram graph client", () => {
  it("publishes a single-image feed post with status polling", async () => {
    const { fetchImpl, recorded } = createMockFetch([
      { body: { id: "container-single-1" } },
      { body: { status_code: "IN_PROGRESS" } },
      { body: { status_code: "FINISHED" } },
      { body: { id: "media-single-1" } },
    ]);

    const client = createInstagramGraphClient({
      igUserId: "178414000001",
      accessToken: "secret-token-xyz",
      fetchImpl,
      sleepImpl: async () => {},
      pollIntervalMs: 1,
    });

    const result = await client.publishFeedPost({
      imageUrls: ["https://cdn.example.com/feed-0.jpg"],
      caption: "Jogos de hoje!",
    });

    expect(result).toEqual({
      containerId: "container-single-1",
      mediaId: "media-single-1",
      requestsUsed: 4,
    });
    expect(recorded[0].url).toBe(
      "https://graph.facebook.com/v22.0/178414000001/media"
    );
    expect(recorded[0].body).toContain("image_url=https%3A%2F%2Fcdn.example.com%2Ffeed-0.jpg");
    expect(recorded[0].body).toContain("caption=Jogos+de+hoje%21");
    expect(recorded[3].url).toBe(
      "https://graph.facebook.com/v22.0/178414000001/media_publish"
    );
    expect(recorded[3].body).toContain("creation_id=container-single-1");
  });

  it("publishes a multi-slide carousel feed post", async () => {
    const { fetchImpl, recorded } = createMockFetch([
      { body: { id: "child-1" } },
      { body: { status_code: "FINISHED" } },
      { body: { id: "child-2" } },
      { body: { status_code: "FINISHED" } },
      { body: { id: "carousel-parent-1" } },
      { body: { status_code: "FINISHED" } },
      { body: { id: "media-carousel-1" } },
    ]);

    const client = createInstagramGraphClient({
      igUserId: "178414000001",
      accessToken: "secret-token-xyz",
      apiBaseUrl: "https://graph.instagram.com/",
      fetchImpl,
      sleepImpl: async () => {},
    });

    const result = await client.publishFeedPost({
      imageUrls: [
        "https://cdn.example.com/feed-0.jpg",
        "https://cdn.example.com/feed-1.jpg",
      ],
      caption: "Carrossel de hoje",
    });

    expect(result).toEqual({
      containerId: "carousel-parent-1",
      mediaId: "media-carousel-1",
      requestsUsed: 7,
    });
    expect(recorded[0].url).toBe("https://graph.instagram.com/178414000001/media");
    expect(recorded[0].body).toContain("is_carousel_item=true");
    expect(recorded[4].body).toContain("media_type=CAROUSEL");
    expect(recorded[4].body).toContain("children=child-1%2Cchild-2");
  });

  it("publishes a Story via media_type=STORIES", async () => {
    const { fetchImpl, recorded } = createMockFetch([
      { body: { id: "story-container-1" } },
      { body: { status_code: "FINISHED" } },
      { body: { id: "story-media-1" } },
    ]);

    const client = createInstagramGraphClient({
      igUserId: "178414000001",
      accessToken: "secret-token-xyz",
      fetchImpl,
      sleepImpl: async () => {},
    });

    const result = await client.publishStory({
      imageUrl: "https://cdn.example.com/story-0.jpg",
    });

    expect(result).toEqual({
      containerId: "story-container-1",
      mediaId: "story-media-1",
      requestsUsed: 3,
    });
    expect(recorded[0].body).toContain("media_type=STORIES");
  });

  it("throws descriptive errors and redacts the access token", async () => {
    const { fetchImpl } = createMockFetch([
      {
        status: 400,
        body: {
          error: {
            message: "Invalid image format for token secret-token-xyz",
            code: 36003,
          },
        },
      },
    ]);

    const client = createInstagramGraphClient({
      igUserId: "178414000001",
      accessToken: "secret-token-xyz",
      fetchImpl,
      sleepImpl: async () => {},
    });

    await expect(
      client.publishStory({ imageUrl: "https://cdn.example.com/bad.png" })
    ).rejects.toThrow("Invalid image format for token [REDACTED]");
  });

  it("fails when container processing returns ERROR", async () => {
    const { fetchImpl } = createMockFetch([
      { body: { id: "story-container-err" } },
      { body: { status_code: "ERROR", status: "Media download failed" } },
    ]);

    const client = createInstagramGraphClient({
      igUserId: "178414000001",
      accessToken: "secret-token-xyz",
      fetchImpl,
      sleepImpl: async () => {},
    });

    await expect(
      client.publishStory({ imageUrl: "https://cdn.example.com/story-err.jpg" })
    ).rejects.toThrow("Media download failed");
  });
});
