import type { Metadata } from "next";
import { cacheLife } from "next/cache";
import { SiteShell } from "@/components/SiteShell";
import { TodayScheduleBoard } from "@/components/TodayScheduleBoard";
import { getTodaySchedule } from "@/lib/data/repository";
import { buildSportsEventJsonLd } from "@/lib/domain/schedule";
import { buildPublicMetadata, SITE_URL } from "@/lib/seo/metadata";

async function getCachedTodaySchedule() {
  "use cache";
  cacheLife("minutes");
  return getTodaySchedule();
}

export async function generateMetadata(): Promise<Metadata> {
  const schedule = await getCachedTodaySchedule();
  return buildPublicMetadata({
    title: `Jogos de Hoje (${schedule.dateLabelPtBr}) — Onde Assistir no YouTube e Disney+`,
    description: `Confira ${schedule.matches.length} partidas de hoje em horário de Brasília, descubra onde assistir oficialmente no YouTube aberto (gratuito) ou Disney+ e monte sua maratona de futebol.`,
    canonicalPath: "/",
  });
}

export default async function HomePage() {
  const schedule = await getCachedTodaySchedule();
  const jsonLd = buildSportsEventJsonLd(
    schedule.matches,
    SITE_URL,
    "Jogos de Hoje — Rodada na Tela"
  );

  return (
    <SiteShell activePath="/">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />

      <div className="mb-6">
        <h1 className="font-display text-4xl font-extrabold tracking-tight text-[#111827] sm:text-5xl">
          Jogos de Hoje
        </h1>
        <p className="mt-1.5 max-w-2xl text-sm text-[#4B5563]">
          Descubra onde assistir às partidas de hoje no YouTube aberto ou
          Disney+ e monte sua sequência em horário de Brasília.
        </p>
      </div>

      <TodayScheduleBoard
        matches={schedule.matches}
        dateLabelPtBr={schedule.dateLabelPtBr}
        generatedAtIso={schedule.generatedAtIso}
      />
    </SiteShell>
  );
}
