import { getBrasiliaDateKey } from "../domain/schedule";
import type { AgendaDoDia } from "../domain/types";
import type { InstagramGraphPublisher } from "./graph-client";
import {
  buildInstagramPublishPlan,
  type InstagramSlide,
} from "./planner";

export type InstagramPublishTarget = "feed" | "story";

export interface ExistingPublishedSlot {
  publicationType: InstagramPublishTarget;
  slotIndex: number;
  instagramMediaId: string | null;
}

export interface SocialPublicationRecordInput {
  syncRunId: string | null;
  platform: "instagram";
  publicationType: InstagramPublishTarget;
  dateKeyBrt: string;
  slotIndex: number;
  status: "pending" | "published" | "failed" | "skipped";
  matchCount: number;
  slideCount: number;
  caption: string | null;
  imageUrls: string[];
  instagramContainerId: string | null;
  instagramMediaId: string | null;
  errorMessage: string | null;
  publishedAt: string | null;
}

export interface InstagramPublishStoreAdapter {
  startSyncRun(jobName: string): Promise<string | null>;
  finishSyncRun(
    runId: string | null,
    params: {
      status: "succeeded" | "failed";
      requestsUsed: number;
      fixturesUpserted: number;
      changesDetected: number;
      errorMessage?: string | null;
    }
  ): Promise<void>;
  getPublishedSlotsForDate(
    dateKeyBrt: string
  ): Promise<ExistingPublishedSlot[]>;
  recordPublication(entry: SocialPublicationRecordInput): Promise<void>;
  uploadSlideImage(params: {
    storagePath: string;
    jpegBuffer: Buffer;
  }): Promise<string>;
}

export interface InstagramItemOutcome {
  publicationType: InstagramPublishTarget;
  slotIndex: number;
  status: "published" | "skipped" | "failed" | "dry_run";
  slideCount: number;
  imageUrls: string[];
  instagramContainerId?: string | null;
  instagramMediaId?: string | null;
  reason?: string;
  errorMessage?: string;
}

export interface InstagramPublishRunResult {
  status: "succeeded" | "skipped" | "failed";
  dateKeyBrt: string;
  dateLabelPtBr: string;
  dryRun: boolean;
  matchCount: number;
  feedSlideCount: number;
  storySlideCount: number;
  publishedCount: number;
  skippedCount: number;
  failedCount: number;
  requestsUsed: number;
  caption: string;
  items: InstagramItemOutcome[];
  errorMessage: string | null;
}

export interface RunInstagramPublishDeps {
  getScheduleForDate: (dateKeyBrt: string, now?: Date) => Promise<AgendaDoDia>;
  renderSlideJpeg: (
    slide: InstagramSlide,
    options?: { siteHost?: string }
  ) => Promise<Buffer>;
  store: InstagramPublishStoreAdapter;
  publisher: InstagramGraphPublisher | null;
}

export interface RunInstagramPublishOptions {
  dateKeyBrt?: string;
  jobName?: string;
  targets?: InstagramPublishTarget[];
  dryRun?: boolean;
  force?: boolean;
  now?: Date;
  siteHost?: string;
}

function getErrorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

export async function runInstagramDailyPublish(
  deps: RunInstagramPublishDeps,
  options: RunInstagramPublishOptions = {}
): Promise<InstagramPublishRunResult> {
  const now = options.now ?? new Date();
  const dateKeyBrt = options.dateKeyBrt || getBrasiliaDateKey(now);
  const jobName = options.jobName ?? "instagram-daily-publish";
  const targets: InstagramPublishTarget[] =
    options.targets && options.targets.length > 0
      ? Array.from(new Set(options.targets))
      : ["feed", "story"];
  const dryRun = Boolean(options.dryRun);
  const force = Boolean(options.force);
  const siteHost = options.siteHost ?? "rodadanatela.com.br";

  const syncRunId = dryRun ? null : await deps.store.startSyncRun(jobName);
  const storageRunTag = syncRunId ?? `dryrun-${now.getTime()}`;

  const items: InstagramItemOutcome[] = [];
  let requestsUsed = 0;

  try {
    const schedule = await deps.getScheduleForDate(dateKeyBrt, now);
    const plan = buildInstagramPublishPlan({
      dateKeyBrt: schedule.dateKeyBrt,
      dateLabelPtBr: schedule.dateLabelPtBr,
      matches: schedule.matches,
      siteHost,
    });

    if (plan.matches.length === 0) {
      const reason =
        "Nenhuma partida com transmissão confirmada para a data selecionada.";
      for (const target of targets) {
        items.push({
          publicationType: target,
          slotIndex: 0,
          status: "skipped",
          slideCount: 0,
          imageUrls: [],
          reason,
        });
        if (!dryRun) {
          await deps.store.recordPublication({
            syncRunId,
            platform: "instagram",
            publicationType: target,
            dateKeyBrt,
            slotIndex: 0,
            status: "skipped",
            matchCount: 0,
            slideCount: 0,
            caption: null,
            imageUrls: [],
            instagramContainerId: null,
            instagramMediaId: null,
            errorMessage: reason,
            publishedAt: null,
          });
        }
      }

      await deps.store.finishSyncRun(syncRunId, {
        status: "succeeded",
        requestsUsed: 0,
        fixturesUpserted: 0,
        changesDetected: 0,
        errorMessage: null,
      });

      return {
        status: "skipped",
        dateKeyBrt,
        dateLabelPtBr: plan.dateLabelPtBr,
        dryRun,
        matchCount: 0,
        feedSlideCount: 0,
        storySlideCount: 0,
        publishedCount: 0,
        skippedCount: items.length,
        failedCount: 0,
        requestsUsed: 0,
        caption: "",
        items,
        errorMessage: null,
      };
    }

    if (!dryRun && !deps.publisher) {
      throw new Error(
        "Credenciais do Instagram (INSTAGRAM_USER_ID e INSTAGRAM_ACCESS_TOKEN) não configuradas no servidor."
      );
    }

    const existingSlots = force
      ? []
      : await deps.store.getPublishedSlotsForDate(dateKeyBrt);
    const existingSet = new Set(
      existingSlots.map((slot) => `${slot.publicationType}:${slot.slotIndex}`)
    );

    // 1. Feed publication (single image or carousel)
    if (targets.includes("feed") && plan.feedSlides.length > 0) {
      if (!force && existingSet.has("feed:0")) {
        const reason = "Feed já publicado anteriormente nesta data.";
        items.push({
          publicationType: "feed",
          slotIndex: 0,
          status: "skipped",
          slideCount: plan.feedSlides.length,
          imageUrls: [],
          reason,
        });
      } else {
        const imageUrls: string[] = [];
        try {
          for (const slide of plan.feedSlides) {
            const jpegBuffer = await deps.renderSlideJpeg(slide, { siteHost });
            const storagePath = `instagram/${dateKeyBrt}/${storageRunTag}/feed-${slide.slideIndex}.jpg`;
            const url = await deps.store.uploadSlideImage({
              storagePath,
              jpegBuffer,
            });
            imageUrls.push(url);
          }

          if (dryRun) {
            items.push({
              publicationType: "feed",
              slotIndex: 0,
              status: "dry_run",
              slideCount: plan.feedSlides.length,
              imageUrls,
            });
          } else {
            const published = await deps.publisher!.publishFeedPost({
              imageUrls,
              caption: plan.caption,
            });
            requestsUsed += published.requestsUsed;

            const publishedAt = new Date().toISOString();
            await deps.store.recordPublication({
              syncRunId,
              platform: "instagram",
              publicationType: "feed",
              dateKeyBrt,
              slotIndex: 0,
              status: "published",
              matchCount: plan.matches.length,
              slideCount: plan.feedSlides.length,
              caption: plan.caption,
              imageUrls,
              instagramContainerId: published.containerId,
              instagramMediaId: published.mediaId,
              errorMessage: null,
              publishedAt,
            });

            items.push({
              publicationType: "feed",
              slotIndex: 0,
              status: "published",
              slideCount: plan.feedSlides.length,
              imageUrls,
              instagramContainerId: published.containerId,
              instagramMediaId: published.mediaId,
            });
          }
        } catch (error) {
          const message = getErrorMessage(error);
          if (!dryRun) {
            await deps.store.recordPublication({
              syncRunId,
              platform: "instagram",
              publicationType: "feed",
              dateKeyBrt,
              slotIndex: 0,
              status: "failed",
              matchCount: plan.matches.length,
              slideCount: plan.feedSlides.length,
              caption: plan.caption,
              imageUrls,
              instagramContainerId: null,
              instagramMediaId: null,
              errorMessage: message,
              publishedAt: null,
            });
          }
          items.push({
            publicationType: "feed",
            slotIndex: 0,
            status: "failed",
            slideCount: plan.feedSlides.length,
            imageUrls,
            errorMessage: message,
          });
        }
      }
    }

    // 2. Story sequence
    if (targets.includes("story") && plan.storySlides.length > 0) {
      for (const slide of plan.storySlides) {
        const slotIndex = slide.slideIndex;
        if (!force && existingSet.has(`story:${slotIndex}`)) {
          items.push({
            publicationType: "story",
            slotIndex,
            status: "skipped",
            slideCount: 1,
            imageUrls: [],
            reason: `Story #${slotIndex + 1} já publicado anteriormente nesta data.`,
          });
          continue;
        }

        const imageUrls: string[] = [];
        try {
          const jpegBuffer = await deps.renderSlideJpeg(slide, { siteHost });
          const storagePath = `instagram/${dateKeyBrt}/${storageRunTag}/story-${slotIndex}.jpg`;
          const url = await deps.store.uploadSlideImage({
            storagePath,
            jpegBuffer,
          });
          imageUrls.push(url);

          if (dryRun) {
            items.push({
              publicationType: "story",
              slotIndex,
              status: "dry_run",
              slideCount: 1,
              imageUrls,
            });
          } else {
            const published = await deps.publisher!.publishStory({
              imageUrl: url,
            });
            requestsUsed += published.requestsUsed;

            const publishedAt = new Date().toISOString();
            await deps.store.recordPublication({
              syncRunId,
              platform: "instagram",
              publicationType: "story",
              dateKeyBrt,
              slotIndex,
              status: "published",
              matchCount: slide.matches.length,
              slideCount: 1,
              caption: null,
              imageUrls,
              instagramContainerId: published.containerId,
              instagramMediaId: published.mediaId,
              errorMessage: null,
              publishedAt,
            });

            items.push({
              publicationType: "story",
              slotIndex,
              status: "published",
              slideCount: 1,
              imageUrls,
              instagramContainerId: published.containerId,
              instagramMediaId: published.mediaId,
            });
          }
        } catch (error) {
          const message = getErrorMessage(error);
          if (!dryRun) {
            await deps.store.recordPublication({
              syncRunId,
              platform: "instagram",
              publicationType: "story",
              dateKeyBrt,
              slotIndex,
              status: "failed",
              matchCount: slide.matches.length,
              slideCount: 1,
              caption: null,
              imageUrls,
              instagramContainerId: null,
              instagramMediaId: null,
              errorMessage: message,
              publishedAt: null,
            });
          }
          items.push({
            publicationType: "story",
            slotIndex,
            status: "failed",
            slideCount: 1,
            imageUrls,
            errorMessage: message,
          });
        }
      }
    }

    const publishedCount = items.filter((i) => i.status === "published").length;
    const skippedCount = items.filter((i) => i.status === "skipped").length;
    const failedCount = items.filter((i) => i.status === "failed").length;
    const failedMessages = items
      .filter((i) => i.status === "failed" && i.errorMessage)
      .map(
        (i) =>
          `${i.publicationType}#${i.slotIndex + 1}: ${i.errorMessage}`
      );
    const errorMessage =
      failedMessages.length > 0 ? failedMessages.join(" | ") : null;

    const status: InstagramPublishRunResult["status"] =
      failedCount > 0
        ? "failed"
        : publishedCount === 0 && !dryRun
          ? "skipped"
          : "succeeded";

    await deps.store.finishSyncRun(syncRunId, {
      status: failedCount > 0 ? "failed" : "succeeded",
      requestsUsed,
      fixturesUpserted: plan.matches.length,
      changesDetected: publishedCount,
      errorMessage,
    });

    return {
      status,
      dateKeyBrt,
      dateLabelPtBr: plan.dateLabelPtBr,
      dryRun,
      matchCount: plan.matches.length,
      feedSlideCount: plan.feedSlides.length,
      storySlideCount: plan.storySlides.length,
      publishedCount,
      skippedCount,
      failedCount,
      requestsUsed,
      caption: plan.caption,
      items,
      errorMessage,
    };
  } catch (error) {
    const message = getErrorMessage(error);
    await deps.store.finishSyncRun(syncRunId, {
      status: "failed",
      requestsUsed,
      fixturesUpserted: 0,
      changesDetected: 0,
      errorMessage: message,
    });

    return {
      status: "failed",
      dateKeyBrt,
      dateLabelPtBr: dateKeyBrt,
      dryRun,
      matchCount: 0,
      feedSlideCount: 0,
      storySlideCount: 0,
      publishedCount: 0,
      skippedCount: 0,
      failedCount: 1,
      requestsUsed,
      caption: "",
      items,
      errorMessage: message,
    };
  }
}
