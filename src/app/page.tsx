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
        <h1 className="text-3xl font-extrabold tracking-tight text-white sm:text-4xl">
          Jogos de Hoje
        </h1>
        <p className="mt-1.5 text-sm text-zinc-400">
          Descubra qual partida assistir hoje, veja onde passa oficialmente e
          marque suas partidas para montar sua maratona.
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
