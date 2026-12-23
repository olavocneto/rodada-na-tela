import { describe, expect, it, vi } from "vitest";
import type { AgendaDoDia, Partida } from "../domain/types";
import type { InstagramGraphPublisher } from "./graph-client";
import {
  type ExistingPublishedSlot,
  type InstagramPublishStoreAdapter,
  runInstagramDailyPublish,
  type SocialPublicationRecordInput,
} from "./publish";

function makeMatch(index: number): Partida {
  const hh = String(14 + (index % 8)).padStart(2, "0");
  return {
    id: `m-${index}`,
    apiFootballFixtureId: 500 + index,
    slug: `home-${index}-x-away-${index}`,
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
      id: `h-${index}`,
      slug: `home-${index}`,
      name: `Time A ${index}`,
      shortName: `TA${index}`,
    },
    awayTeam: {
      id: `a-${index}`,
      slug: `away-${index}`,
      name: `Time B ${index}`,
      shortName: `TB${index}`,
    },
    roundName: null,
    venueName: null,
    syncedKickoffAt: `2026-12-19T${hh}:00:00-03:00`,
    syncedStatus: "scheduled",
    effectiveKickoffAt: `2026-12-19T${hh}:00:00-03:00`,
    effectiveStatus: "scheduled",
    homeScore: null,
    awayScore: null,
    needsReview: false,
    lastSyncedAt: null,
    broadcasts: [
      {
        id: `b-${index}`,
        status: "confirmed",
        platform: "tv_aberta",
        channelName: "Globo",
        regionCode: "BR",
        isManualOverride: false,
        verifiedAt: "2026-12-19T09:00:00Z",
      },
    ],
  };
}

function createFakeStore(
  existingSlots: ExistingPublishedSlot[] = []
): {
  store: InstagramPublishStoreAdapter;
  records: SocialPublicationRecordInput[];
  uploads: string[];
  finishedRuns: Array<{ status: string; changesDetected: number }>;
} {
  const records: SocialPublicationRecordInput[] = [];
  const uploads: string[] = [];
  const finishedRuns: Array<{ status: string; changesDetected: number }> = [];

  const store: InstagramPublishStoreAdapter = {
    async startSyncRun() {
      return "run-uuid-1";
    },
    async finishSyncRun(_runId, params) {
      finishedRuns.push({
        status: params.status,
        changesDetected: params.changesDetected,
      });
    },
    async getPublishedSlotsForDate() {
      return existingSlots;
    },
    async recordPublication(entry) {
      records.push(entry);
    },
    async uploadSlideImage({ storagePath }) {
      uploads.push(storagePath);
      return `https://storage.example.com/social-media/${storagePath}`;
    },
  };

  return { store, records, uploads, finishedRuns };
}

function createFakeSchedule(matchCount: number): AgendaDoDia {
  return {
    dateKeyBrt: "2026-12-19",
    dateLabelPtBr: "sábado, 19 de dezembro",
    generatedAtIso: "2026-12-19T11:00:00Z",
    matches: Array.from({ length: matchCount }, (_, i) => makeMatch(i)),
  };
}

describe("runInstagramDailyPublish", () => {
  it("skips publication cleanly when there are no confirmed matches", async () => {
    const { store, records, uploads } = createFakeStore();
    const publisher: InstagramGraphPublisher = {
      publishFeedPost: vi.fn(),
      publishStory: vi.fn(),
    };

    const result = await runInstagramDailyPublish(
      {
        getScheduleForDate: async () => createFakeSchedule(0),
        renderSlideJpeg: async () => Buffer.from("fake-jpeg"),
        store,
        publisher,
      },
      { dateKeyBrt: "2026-12-19" }
    );

    expect(result.status).toBe("skipped");
    expect(result.publishedCount).toBe(0);
    expect(uploads).toHaveLength(0);
    expect(records.every((r) => r.status === "skipped")).toBe(true);
    expect(publisher.publishFeedPost).not.toHaveBeenCalled();
  });

  it("publishes Feed carousel and Story sequence on a busy matchday", async () => {
    const { store, records, uploads, finishedRuns } = createFakeStore();
    const publisher: InstagramGraphPublisher = {
      publishFeedPost: vi.fn(async () => ({
        containerId: "c-feed",
        mediaId: "m-feed",
        requestsUsed: 5,
      })),
      publishStory: vi.fn(async () => ({
        containerId: "c-story",
        mediaId: "m-story",
        requestsUsed: 3,
      })),
    };

    // 8 matches -> 2 feed slides (5+3), 2 story slides (6+2)
    const result = await runInstagramDailyPublish(
      {
        getScheduleForDate: async () => createFakeSchedule(8),
        renderSlideJpeg: async () => Buffer.from("fake-jpeg"),
        store,
        publisher,
      },
      { dateKeyBrt: "2026-12-19" }
    );

    expect(result.status).toBe("succeeded");
    expect(result.feedSlideCount).toBe(2);
    expect(result.storySlideCount).toBe(2);
    expect(result.publishedCount).toBe(3); // 1 feed carousel + 2 stories
    expect(result.requestsUsed).toBe(11);
    expect(uploads).toHaveLength(4); // 2 feed + 2 story images
    expect(records).toHaveLength(3);
    expect(finishedRuns[0]).toEqual({
      status: "succeeded",
      changesDetected: 3,
    });
  });

  it("is idempotent and resumes only unpublished slots unless force=true", async () => {
    const { store, uploads } = createFakeStore([
      { publicationType: "feed", slotIndex: 0, instagramMediaId: "m-feed" },
      { publicationType: "story", slotIndex: 0, instagramMediaId: "m-story-0" },
    ]);

    const publisher: InstagramGraphPublisher = {
      publishFeedPost: vi.fn(),
      publishStory: vi.fn(async () => ({
        containerId: "c-story-1",
        mediaId: "m-story-1",
        requestsUsed: 3,
      })),
    };

    // 8 matches -> feed:0 + story:0 already done, only story:1 should run!
    const result = await runInstagramDailyPublish(
      {
        getScheduleForDate: async () => createFakeSchedule(8),
        renderSlideJpeg: async () => Buffer.from("fake-jpeg"),
        store,
        publisher,
      },
      { dateKeyBrt: "2026-12-19", force: false }
    );

    expect(result.status).toBe("succeeded");
    expect(result.publishedCount).toBe(1);
    expect(result.skippedCount).toBe(2);
    expect(uploads).toHaveLength(1);
    expect(uploads[0]).toContain("story-1.jpg");
    expect(publisher.publishFeedPost).not.toHaveBeenCalled();
    expect(publisher.publishStory).toHaveBeenCalledTimes(1);
  });

  it("supports dryRun mode without calling Instagram Graph API or writing sync runs", async () => {
    const { store, records, uploads } = createFakeStore();

    const result = await runInstagramDailyPublish(
      {
        getScheduleForDate: async () => createFakeSchedule(4),
        renderSlideJpeg: async () => Buffer.from("fake-jpeg"),
        store,
        publisher: null,
      },
      { dateKeyBrt: "2026-12-19", dryRun: true }
    );

    expect(result.status).toBe("succeeded");
    expect(result.dryRun).toBe(true);
    expect(uploads).toHaveLength(2); // 1 feed + 1 story
    expect(records).toHaveLength(0);
    expect(result.items.every((item) => item.status === "dry_run")).toBe(true);
  });

  it("records partial failure without aborting remaining items", async () => {
    const { store, records, finishedRuns } = createFakeStore();
    const publisher: InstagramGraphPublisher = {
      publishFeedPost: vi.fn(async () => {
        throw new Error("Meta 400 error");
      }),
      publishStory: vi.fn(async () => ({
        containerId: "c-story",
        mediaId: "m-story",
        requestsUsed: 3,
      })),
    };

    const result = await runInstagramDailyPublish(
      {
        getScheduleForDate: async () => createFakeSchedule(4),
        renderSlideJpeg: async () => Buffer.from("fake-jpeg"),
        store,
        publisher,
      },
      { dateKeyBrt: "2026-12-19" }
    );

    expect(result.status).toBe("failed");
    expect(result.failedCount).toBe(1);
    expect(result.publishedCount).toBe(1);
    expect(result.errorMessage).toContain("Meta 400 error");
    expect(records.find((r) => r.publicationType === "feed")?.status).toBe(
      "failed"
    );
    expect(records.find((r) => r.publicationType === "story")?.status).toBe(
      "published"
    );
    expect(finishedRuns[0]?.status).toBe("failed");
  });
});
