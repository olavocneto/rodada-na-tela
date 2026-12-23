import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { getScheduleForDate } from "../data/repository";
import { SITE_URL } from "../seo/metadata";
import {
  createInstagramGraphClient,
  DEFAULT_INSTAGRAM_GRAPH_API_BASE,
} from "./graph-client";
import {
  type ExistingPublishedSlot,
  type InstagramPublishRunResult,
  type InstagramPublishStoreAdapter,
  runInstagramDailyPublish,
  type RunInstagramPublishOptions,
} from "./publish";
import { renderInstagramSlideJpeg } from "./render";

export const SOCIAL_MEDIA_BUCKET = "social-media";

export interface InstagramConfigStatus {
  hasInstagramUserId: boolean;
  hasInstagramAccessToken: boolean;
  hasSupabaseServiceKey: boolean;
  graphApiBase: string;
  isReadyToPublish: boolean;
}

export function getInstagramConfigStatus(): InstagramConfigStatus {
  const hasInstagramUserId = Boolean(process.env.INSTAGRAM_USER_ID?.trim());
  const hasInstagramAccessToken = Boolean(
    process.env.INSTAGRAM_ACCESS_TOKEN?.trim()
  );
  const hasSupabaseServiceKey = Boolean(
    process.env.NEXT_PUBLIC_SUPABASE_URL?.trim() &&
      process.env.SUPABASE_SECRET_KEY?.trim()
  );
  const graphApiBase =
    process.env.INSTAGRAM_GRAPH_API_BASE?.trim() ||
    DEFAULT_INSTAGRAM_GRAPH_API_BASE;

  return {
    hasInstagramUserId,
    hasInstagramAccessToken,
    hasSupabaseServiceKey,
    graphApiBase,
    isReadyToPublish:
      hasInstagramUserId && hasInstagramAccessToken && hasSupabaseServiceKey,
  };
}

function getSiteHost(): string {
  try {
    return new URL(SITE_URL).host.replace(/^www\./, "");
  } catch {
    return "rodadanatela.com.br";
  }
}

function createServiceSupabaseClient(): SupabaseClient {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const secretKey = process.env.SUPABASE_SECRET_KEY?.trim();

  if (!url || !secretKey) {
    throw new Error(
      "NEXT_PUBLIC_SUPABASE_URL e SUPABASE_SECRET_KEY são obrigatórios para publicar no Instagram."
    );
  }

  return createClient(url, secretKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

export function createSupabaseInstagramStore(
  supabase: SupabaseClient = createServiceSupabaseClient()
): InstagramPublishStoreAdapter {
  return {
    async startSyncRun(jobName) {
      const { data, error } = await supabase
        .from("sync_runs")
        .insert({
          job_name: jobName,
          status: "running",
          requests_used: 0,
          fixtures_upserted: 0,
          changes_detected: 0,
        })
        .select("id")
        .single();

      if (error) throw error;
      return data.id as string;
    },

    async finishSyncRun(runId, params) {
      if (!runId) return;
      const { error } = await supabase
        .from("sync_runs")
        .update({
          status: params.status,
          requests_used: params.requestsUsed,
          fixtures_upserted: params.fixturesUpserted,
          changes_detected: params.changesDetected,
          error_message: params.errorMessage ?? null,
          finished_at: new Date().toISOString(),
        })
        .eq("id", runId);

      if (error) throw error;
    },

    async getPublishedSlotsForDate(dateKeyBrt) {
      const { data, error } = await supabase
        .from("social_publications")
        .select("publication_type, slot_index, instagram_media_id")
        .eq("platform", "instagram")
        .eq("date_key_brt", dateKeyBrt)
        .eq("status", "published");

      if (error) throw error;
      return (data ?? []).map(
        (row): ExistingPublishedSlot => ({
          publicationType: row.publication_type as "feed" | "story",
          slotIndex: row.slot_index as number,
          instagramMediaId: row.instagram_media_id as string | null,
        })
      );
    },

    async recordPublication(entry) {
      const { error } = await supabase.from("social_publications").insert({
        sync_run_id: entry.syncRunId,
        platform: entry.platform,
        publication_type: entry.publicationType,
        date_key_brt: entry.dateKeyBrt,
        slot_index: entry.slotIndex,
        status: entry.status,
        match_count: entry.matchCount,
        slide_count: entry.slideCount,
        caption: entry.caption,
        image_urls: entry.imageUrls,
        instagram_container_id: entry.instagramContainerId,
        instagram_media_id: entry.instagramMediaId,
        error_message: entry.errorMessage,
        published_at: entry.publishedAt,
      });

      if (error) throw error;
    },

    async uploadSlideImage({ storagePath, jpegBuffer }) {
      const { error } = await supabase.storage
        .from(SOCIAL_MEDIA_BUCKET)
        .upload(storagePath, jpegBuffer, {
          contentType: "image/jpeg",
          upsert: true,
          cacheControl: "31536000",
        });

      if (error) {
        throw new Error(
          `Falha ao enviar imagem para Supabase Storage (${SOCIAL_MEDIA_BUCKET}/${storagePath}): ${error.message}`
        );
      }

      const { data } = supabase.storage
        .from(SOCIAL_MEDIA_BUCKET)
        .getPublicUrl(storagePath);

      return data.publicUrl;
    },
  };
}

function createDryRunMemoryStore(): InstagramPublishStoreAdapter {
  return {
    async startSyncRun() {
      return null;
    },
    async finishSyncRun() {},
    async getPublishedSlotsForDate() {
      return [];
    },
    async recordPublication() {},
    async uploadSlideImage({ storagePath }) {
      return `dry-run://${SOCIAL_MEDIA_BUCKET}/${storagePath}`;
    },
  };
}

export async function executeConfiguredInstagramPublish(
  options: RunInstagramPublishOptions = {}
): Promise<
  | { missingCredentials: true; error: string }
  | { missingCredentials: false; result: InstagramPublishRunResult }
> {
  const config = getInstagramConfigStatus();

  if (!options.dryRun) {
    if (!config.hasSupabaseServiceKey) {
      return {
        missingCredentials: true,
        error:
          "NEXT_PUBLIC_SUPABASE_URL e SUPABASE_SECRET_KEY não configuradas no servidor.",
      };
    }
    if (!config.hasInstagramUserId || !config.hasInstagramAccessToken) {
      return {
        missingCredentials: true,
        error:
          "INSTAGRAM_USER_ID e INSTAGRAM_ACCESS_TOKEN não configuradas no servidor.",
      };
    }
  }

  const store = config.hasSupabaseServiceKey
    ? createSupabaseInstagramStore()
    : createDryRunMemoryStore();

  const publisher =
    !options.dryRun &&
    config.hasInstagramUserId &&
    config.hasInstagramAccessToken
      ? createInstagramGraphClient({
          igUserId: process.env.INSTAGRAM_USER_ID!.trim(),
          accessToken: process.env.INSTAGRAM_ACCESS_TOKEN!.trim(),
          apiBaseUrl: config.graphApiBase,
        })
      : null;

  const result = await runInstagramDailyPublish(
    {
      getScheduleForDate,
      renderSlideJpeg: renderInstagramSlideJpeg,
      store,
      publisher,
    },
    {
      ...options,
      siteHost: options.siteHost ?? getSiteHost(),
    }
  );

  return { missingCredentials: false, result };
}
