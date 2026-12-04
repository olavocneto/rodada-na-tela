import type { Metadata } from "next";
import { cacheLife } from "next/cache";
import { SiteShell } from "@/components/SiteShell";
import { TodayScheduleBoard } from "@/components/TodayScheduleBoard";
import { getUpcomingSchedule } from "@/lib/data/repository";
import { buildSportsEventJsonLd, filterMatches } from "@/lib/domain/schedule";
import { buildPublicMetadata, SITE_URL } from "@/lib/seo/metadata";

async function getCachedDisneySchedule() {
  "use cache";
  cacheLife("minutes");
  const now = new Date();
  const upcoming = await getUpcomingSchedule(7, now);
  return {
    matches: filterMatches(upcoming, { platform: "disney_plus" }, now),
    generatedAtIso: now.toISOString(),
  };
}

export async function generateMetadata(): Promise<Metadata> {
  const schedule = await getCachedDisneySchedule();
  return buildPublicMetadata({
    title: "Jogos na Disney+ Hoje e na Semana — Agenda Oficial no Brasil",
    description: `Confira ${schedule.matches.length} partidas com transmissão oficial confirmada na Disney+ (requer assinatura) em horário de Brasília.`,
    canonicalPath: "/jogos-na-disney-plus",
  });
}

export default async function DisneyPlusPage() {
  const schedule = await getCachedDisneySchedule();
  const jsonLd = buildSportsEventJsonLd(
    schedule.matches,
    SITE_URL,
    "Jogos na Disney+ — Rodada na Tela"
  );

  return (
    <SiteShell activePath="/jogos-na-disney-plus">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />

      <div className="mb-6">
        <h1 className="font-display text-4xl font-extrabold tracking-tight text-[#111827] sm:text-5xl">
          Jogos na Disney+ (requer assinatura)
        </h1>
        <p className="mt-1.5 max-w-2xl text-sm text-[#4B5563]">
          Partidas com transmissão oficial confirmada na Disney+ para torcedores
          no Brasil.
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
