import type { Metadata } from "next";
import { cacheLife } from "next/cache";
import { SiteShell } from "@/components/SiteShell";
import { TodayScheduleBoard } from "@/components/TodayScheduleBoard";
import { getScheduleForDate } from "@/lib/data/repository";
import {
  buildBreadcrumbJsonLd,
  getLatestDataTimestampIso,
  getTomorrowDateKey,
} from "@/lib/domain/schedule";
import { buildPublicMetadata, SITE_URL } from "@/lib/seo/metadata";

async function getCachedTomorrowSchedule() {
  "use cache";
  cacheLife("minutes");
  const now = new Date();
  const schedule = await getScheduleForDate(getTomorrowDateKey(now), now);
  return {
    ...schedule,
    lastUpdatedIso: getLatestDataTimestampIso(
      schedule.matches,
      schedule.generatedAtIso
    ),
  };
}

export async function generateMetadata(): Promise<Metadata> {
  const schedule = await getCachedTomorrowSchedule();
  return buildPublicMetadata({
    title: `Jogos de Amanhã (${schedule.dateLabelPtBr}): Onde Assistir Ao Vivo`,
    description: `Veja ${schedule.matches.length} partidas de amanhã em horário de Brasília com transmissão oficial confirmada no Brasil.`,
    canonicalPath: "/jogos-de-amanha",
  });
}

export default async function TomorrowPage() {
  const schedule = await getCachedTomorrowSchedule();
  const breadcrumbJsonLd = buildBreadcrumbJsonLd(
    [
      { name: "Início", path: "/" },
      { name: "Jogos de Amanhã", path: "/jogos-de-amanha" },
    ],
    SITE_URL
  );

  return (
    <SiteShell
      activePath="/jogos-de-amanha"
      masthead={
        <div className="space-y-2">
          <h1 className="font-display text-[clamp(2.5rem,5.5vw,4.25rem)] font-extrabold leading-[0.95] tracking-[-0.03em] text-ink">
            Jogos de Amanhã
          </h1>
          <p className="max-w-xl text-base text-muted">
            Planeje sua maratona de amanhã ({schedule.dateLabelPtBr}).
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
