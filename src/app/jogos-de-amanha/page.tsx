import type { Metadata } from "next";
import { cacheLife, cacheTag } from "next/cache";
import { connection } from "next/server";
import { Suspense } from "react";
import { SiteShell } from "@/components/SiteShell";
import { TodayScheduleBoard } from "@/components/TodayScheduleBoard";
import { getScheduleForDate } from "@/lib/data/repository";
import {
  buildBreadcrumbJsonLd,
  getLatestDataTimestampIso,
  getTomorrowDateKey,
} from "@/lib/domain/schedule";
import { buildPublicMetadata, SITE_URL } from "@/lib/seo/metadata";

async function getCachedTomorrowSchedule(tomorrowKeyBrt: string) {
  "use cache";
  cacheTag("schedule", `schedule:${tomorrowKeyBrt}`);
  cacheLife("minutes");
  const schedule = await getScheduleForDate(tomorrowKeyBrt);
  return {
    ...schedule,
    lastUpdatedIso: getLatestDataTimestampIso(
      schedule.matches,
      schedule.generatedAtIso
    ),
  };
}

export async function generateMetadata(): Promise<Metadata> {
  await connection();
  const tomorrowKeyBrt = getTomorrowDateKey(new Date());
  const schedule = await getCachedTomorrowSchedule(tomorrowKeyBrt);
  return buildPublicMetadata({
    title: `Jogos de Amanhã (${schedule.dateLabelPtBr}): Onde Assistir Ao Vivo`,
    description: `Veja ${schedule.matches.length} partidas de amanhã em horário de Brasília com transmissão oficial confirmada no Brasil.`,
    canonicalPath: "/jogos-de-amanha",
  });
}

async function TomorrowScheduleContent() {
  await connection();
  const tomorrowKeyBrt = getTomorrowDateKey(new Date());
  const schedule = await getCachedTomorrowSchedule(tomorrowKeyBrt);

  return (
    <TodayScheduleBoard
      matches={schedule.matches}
      dateLabelPtBr={schedule.dateLabelPtBr}
      generatedAtIso={schedule.generatedAtIso}
      lastUpdatedIso={schedule.lastUpdatedIso}
      hasError={schedule.hasError}
    />
  );
}

export default async function TomorrowPage() {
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
            Planeje sua maratona de amanhã em horário de Brasília.
          </p>
        </div>
      }
    >
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbJsonLd) }}
      />

      <Suspense
        fallback={
          <div className="rounded-lg border border-hairline bg-surface p-6 text-sm text-muted">
            Carregando programação de amanhã...
          </div>
        }
      >
        <TomorrowScheduleContent />
      </Suspense>
    </SiteShell>
  );
}
