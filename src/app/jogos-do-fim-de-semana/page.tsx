import type { Metadata } from "next";
import { cacheLife } from "next/cache";
import { SiteShell } from "@/components/SiteShell";
import { TodayScheduleBoard } from "@/components/TodayScheduleBoard";
import { getUpcomingSchedule } from "@/lib/data/repository";
import {
  buildSportsEventJsonLd,
  filterMatches,
  formatBrasiliaDateLabel,
  getWeekendDateKeys,
} from "@/lib/domain/schedule";
import { buildPublicMetadata, SITE_URL } from "@/lib/seo/metadata";

async function getCachedWeekendSchedule() {
  "use cache";
  cacheLife("minutes");
  const now = new Date();
  const upcoming = await getUpcomingSchedule(7, now);
  const [satKey, sunKey] = getWeekendDateKeys(now);
  const weekendMatches = filterMatches(upcoming, { weekendOnly: true }, now);
  const satLabel = formatBrasiliaDateLabel(new Date(`${satKey}T12:00:00-03:00`));
  const sunLabel = formatBrasiliaDateLabel(new Date(`${sunKey}T12:00:00-03:00`));

  return {
    matches: weekendMatches,
    dateLabelPtBr: `${satLabel} e ${sunLabel}`,
    generatedAtIso: now.toISOString(),
  };
}

export async function generateMetadata(): Promise<Metadata> {
  const schedule = await getCachedWeekendSchedule();
  return buildPublicMetadata({
    title: "Jogos do Fim de Semana — Sábado e Domingo no YouTube e Disney+",
    description: `Confira ${schedule.matches.length} partidas deste sábado e domingo em horário de Brasília e monte sua maratona de fim de semana.`,
    canonicalPath: "/jogos-do-fim-de-semana",
  });
}

export default async function WeekendPage() {
  const schedule = await getCachedWeekendSchedule();
  const jsonLd = buildSportsEventJsonLd(
    schedule.matches,
    SITE_URL,
    "Jogos do Fim de Semana — Rodada na Tela"
  );

  return (
    <SiteShell activePath="/jogos-do-fim-de-semana">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />

      <div className="mb-6">
        <h1 className="font-display text-4xl font-extrabold tracking-tight text-[#111827] sm:text-5xl">
          Jogos do Fim de Semana
        </h1>
        <p className="mt-1.5 max-w-2xl text-sm text-[#4B5563]">
          Sábado e domingo em sequência para você montar sua maratona de
          futebol.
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
