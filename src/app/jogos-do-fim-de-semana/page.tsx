import type { Metadata } from "next";
import { cacheLife } from "next/cache";
import { SiteShell } from "@/components/SiteShell";
import { TodayScheduleBoard } from "@/components/TodayScheduleBoard";
import { getUpcomingSchedule } from "@/lib/data/repository";
import {
  buildBreadcrumbJsonLd,
  filterMatches,
  formatBrasiliaDateLabel,
  getLatestDataTimestampIso,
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
  const satLabel = formatBrasiliaDateLabel(
    new Date(`${satKey}T12:00:00-03:00`)
  );
  const sunLabel = formatBrasiliaDateLabel(
    new Date(`${sunKey}T12:00:00-03:00`)
  );
  const generatedAtIso = now.toISOString();

  return {
    matches: weekendMatches,
    dateLabelPtBr: `${satLabel} e ${sunLabel}`,
    generatedAtIso,
    lastUpdatedIso: getLatestDataTimestampIso(weekendMatches, generatedAtIso),
  };
}

export async function generateMetadata(): Promise<Metadata> {
  const schedule = await getCachedWeekendSchedule();
  return buildPublicMetadata({
    title: "Jogos do Fim de Semana: Sábado e Domingo Onde Assistir Ao Vivo",
    description: `Confira ${schedule.matches.length} partidas deste sábado e domingo em horário de Brasília e monte sua maratona de fim de semana.`,
    canonicalPath: "/jogos-do-fim-de-semana",
  });
}

export default async function WeekendPage() {
  const schedule = await getCachedWeekendSchedule();
  const breadcrumbJsonLd = buildBreadcrumbJsonLd(
    [
      { name: "Início", path: "/" },
      { name: "Jogos do Fim de Semana", path: "/jogos-do-fim-de-semana" },
    ],
    SITE_URL
  );

  return (
    <SiteShell
      activePath="/jogos-do-fim-de-semana"
      masthead={
        <div className="space-y-2">
          <h1 className="font-display text-[clamp(2.5rem,5.5vw,4.25rem)] font-extrabold leading-[0.95] tracking-[-0.03em] text-ink">
            Jogos do Fim de Semana
          </h1>
          <p className="max-w-xl text-base text-muted">
            Sábado e domingo em sequência para você montar sua maratona de
            futebol.
          </p>
        </div>
      }
    >
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbJsonLd) }}
      />

      <TodayScheduleBoard
        matches={schedule.matches}
        dateLabelPtBr={schedule.dateLabelPtBr}
        generatedAtIso={schedule.generatedAtIso}
        lastUpdatedIso={schedule.lastUpdatedIso}
      />
    </SiteShell>
  );
}
