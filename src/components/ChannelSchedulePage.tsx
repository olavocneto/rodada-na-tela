import type { Metadata } from "next";
import { cacheLife } from "next/cache";
import { SiteShell } from "@/components/SiteShell";
import { TodayScheduleBoard } from "@/components/TodayScheduleBoard";
import { getUpcomingSchedule } from "@/lib/data/repository";
import {
  type ChannelId,
  filterMatchesByChannel,
  getChannelById,
} from "@/lib/domain/channels";
import {
  buildBreadcrumbJsonLd,
  getLatestDataTimestampIso,
} from "@/lib/domain/schedule";
import { buildPublicMetadata, SITE_URL } from "@/lib/seo/metadata";

async function getCachedChannelSchedule(channelId: ChannelId) {
  "use cache";
  cacheLife("minutes");
  const now = new Date();
  const upcoming = await getUpcomingSchedule(7, now);
  const matches = filterMatchesByChannel(upcoming, channelId);
  const generatedAtIso = now.toISOString();
  return {
    matches,
    generatedAtIso,
    lastUpdatedIso: getLatestDataTimestampIso(matches, generatedAtIso),
  };
}

export async function buildChannelMetadata(
  channelId: ChannelId
): Promise<Metadata> {
  const channel = getChannelById(channelId);
  const schedule = await getCachedChannelSchedule(channelId);
  const countPrefix =
    schedule.matches.length > 0
      ? `Veja ${schedule.matches.length} ${schedule.matches.length === 1 ? "partida" : "partidas"}: `
      : "";

  return buildPublicMetadata({
    title: channel.title,
    description: `${countPrefix}${channel.description}`,
    canonicalPath: channel.path,
  });
}

export async function ChannelSchedulePage({
  channelId,
}: {
  channelId: ChannelId;
}) {
  const channel = getChannelById(channelId);
  const schedule = await getCachedChannelSchedule(channelId);
  const breadcrumbJsonLd = buildBreadcrumbJsonLd(
    [
      { name: "Início", path: "/" },
      { name: channel.h1, path: channel.path },
    ],
    SITE_URL
  );

  return (
    <SiteShell
      activePath={channel.path}
      masthead={
        <div className="space-y-2">
          <h1 className="font-display text-[clamp(2.5rem,5.5vw,4.25rem)] font-extrabold leading-[0.95] tracking-[-0.03em] text-ink">
            {channel.h1}
          </h1>
          <p className="max-w-xl text-base text-muted">{channel.subtitle}</p>
        </div>
      }
    >
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbJsonLd) }}
      />

      <TodayScheduleBoard
        matches={schedule.matches}
        dateLabelPtBr="Próximos dias"
        generatedAtIso={schedule.generatedAtIso}
        lastUpdatedIso={schedule.lastUpdatedIso}
        hidePlatformFilter
      />
    </SiteShell>
  );
}
