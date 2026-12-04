import type { Metadata } from "next";
import { cacheLife } from "next/cache";
import { SiteShell } from "@/components/SiteShell";
import { TodayScheduleBoard } from "@/components/TodayScheduleBoard";
import { getScheduleForDate } from "@/lib/data/repository";
import {
  buildSportsEventJsonLd,
  getTomorrowDateKey,
} from "@/lib/domain/schedule";
import { buildPublicMetadata, SITE_URL } from "@/lib/seo/metadata";

async function getCachedTomorrowSchedule() {
  "use cache";
  cacheLife("minutes");
  const now = new Date();
  return getScheduleForDate(getTomorrowDateKey(now), now);
}

export async function generateMetadata(): Promise<Metadata> {
  const schedule = await getCachedTomorrowSchedule();
  return buildPublicMetadata({
    title: `Jogos de Amanhã (${schedule.dateLabelPtBr}) — Onde Assistir no YouTube e Disney+`,
    description: `Veja ${schedule.matches.length} partidas de amanhã em horário de Brasília com transmissão oficial no YouTube aberto e Disney+.`,
    canonicalPath: "/jogos-de-amanha",
  });
}

export default async function TomorrowPage() {
  const schedule = await getCachedTomorrowSchedule();
  const jsonLd = buildSportsEventJsonLd(
    schedule.matches,
    SITE_URL,
    "Jogos de Amanhã — Rodada na Tela"
  );

  return (
    <SiteShell activePath="/jogos-de-amanha">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />

      <div className="mb-6">
        <h1 className="font-display text-4xl font-extrabold tracking-tight text-[#111827] sm:text-5xl">
          Jogos de Amanhã
        </h1>
        <p className="mt-1.5 max-w-2xl text-sm text-[#4B5563]">
          Planeje sua maratona de amanhã ({schedule.dateLabelPtBr}) com horários
          de Brasília e transmissões oficiais.
        </p>
      </div>

      <TodayScheduleBoard
        matches={schedule.matches}
        dateLabelPtBr={schedule.dateLabelPtBr}
        generatedAtIso={schedule.generatedAtIso}
        showHero={false}
      />
    </SiteShell>
  );
}
