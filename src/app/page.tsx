import type { Metadata } from "next";
import { cacheLife } from "next/cache";
import { SiteShell } from "@/components/SiteShell";
import { TodayScheduleBoard } from "@/components/TodayScheduleBoard";
import { getTodaySchedule } from "@/lib/data/repository";
import {
  buildOrganizationJsonLd,
  buildWebSiteJsonLd,
  getLatestDataTimestampIso,
} from "@/lib/domain/schedule";
import { buildPublicMetadata, SITE_URL } from "@/lib/seo/metadata";

async function getCachedTodaySchedule() {
  "use cache";
  cacheLife("minutes");
  const schedule = await getTodaySchedule();
  return {
    ...schedule,
    lastUpdatedIso: getLatestDataTimestampIso(
      schedule.matches,
      schedule.generatedAtIso
    ),
  };
}

export async function generateMetadata(): Promise<Metadata> {
  const schedule = await getCachedTodaySchedule();
  return buildPublicMetadata({
    title: `Jogos de Hoje (${schedule.dateLabelPtBr}): Onde Assistir Ao Vivo e Horários`,
    description: `Confira ${schedule.matches.length} partidas de hoje em horário de Brasília, descubra onde assistir oficialmente no Brasil (TV aberta, fechada, PPV e streaming) e monte sua maratona.`,
    canonicalPath: "/",
  });
}

export default async function HomePage() {
  const schedule = await getCachedTodaySchedule();
  const webSiteJsonLd = buildWebSiteJsonLd(SITE_URL);
  const organizationJsonLd = buildOrganizationJsonLd(SITE_URL);
  const matchCountLabel =
    schedule.matches.length === 1
      ? "1 partida programada"
      : `${schedule.matches.length} partidas programadas`;

  return (
    <SiteShell
      activePath="/"
      masthead={
        <div className="space-y-2">
          <h1 className="font-display text-[clamp(2.5rem,5.5vw,4.25rem)] font-extrabold leading-[0.95] tracking-[-0.03em] text-ink">
            Jogos de Hoje
          </h1>
          <p className="max-w-xl text-base text-muted">
            Hoje ({schedule.dateLabelPtBr}) há {matchCountLabel} no Brasil em
            horário de Brasília, com transmissão em TV aberta, fechada, PPV e
            streaming.
          </p>
        </div>
      }
    >
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(webSiteJsonLd) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(organizationJsonLd) }}
      />

      <TodayScheduleBoard
        matches={schedule.matches}
        dateLabelPtBr={schedule.dateLabelPtBr}
        generatedAtIso={schedule.generatedAtIso}
        lastUpdatedIso={schedule.lastUpdatedIso}
        isHomePage
      />
    </SiteShell>
  );
}
