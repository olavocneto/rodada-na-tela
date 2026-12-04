import type { Metadata } from "next";
import { cacheLife } from "next/cache";
import { SiteShell } from "@/components/SiteShell";
import { TodayScheduleBoard } from "@/components/TodayScheduleBoard";
import { getUpcomingSchedule } from "@/lib/data/repository";
import { buildSportsEventJsonLd, filterMatches } from "@/lib/domain/schedule";
import { buildPublicMetadata, SITE_URL } from "@/lib/seo/metadata";

async function getCachedYoutubeSchedule() {
  "use cache";
  cacheLife("minutes");
  const now = new Date();
  const upcoming = await getUpcomingSchedule(7, now);
  return {
    matches: filterMatches(upcoming, { platform: "youtube" }, now),
    generatedAtIso: now.toISOString(),
  };
}

export async function generateMetadata(): Promise<Metadata> {
  const schedule = await getCachedYoutubeSchedule();
  return buildPublicMetadata({
    title: "Jogos no YouTube Hoje e na Semana — Transmissão Gratuita Oficial",
    description: `Veja ${schedule.matches.length} partidas com transmissão confirmada e gratuita no YouTube aberto no Brasil (CazéTV, Canal GOAT e canais oficiais).`,
    canonicalPath: "/jogos-no-youtube",
  });
}

export default async function YoutubePage() {
  const schedule = await getCachedYoutubeSchedule();
  const jsonLd = buildSportsEventJsonLd(
    schedule.matches,
    SITE_URL,
    "Jogos no YouTube — Rodada na Tela"
  );

  return (
    <SiteShell activePath="/jogos-no-youtube">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />

      <div className="mb-6">
        <h1 className="font-display text-4xl font-extrabold tracking-tight text-[#111827] sm:text-5xl">
          Jogos no YouTube (gratuito)
        </h1>
        <p className="mt-1.5 max-w-2xl text-sm text-[#4B5563]">
          Partidas com transmissão oficial confirmada e gratuita no YouTube
          aberto no Brasil.
        </p>
      </div>

      <TodayScheduleBoard
        matches={schedule.matches}
        dateLabelPtBr="Próximos dias"
        generatedAtIso={schedule.generatedAtIso}
        showHero={false}
        hidePlatformFilter
      />
    </SiteShell>
  );
}
