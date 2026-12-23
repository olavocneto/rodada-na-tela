import type { Metadata } from "next";
import { cacheLife, cacheTag } from "next/cache";
import { connection } from "next/server";
import { Suspense } from "react";
import { HomeEditorialSection } from "@/components/HomeEditorialSection";
import { SiteShell } from "@/components/SiteShell";
import { TodayScheduleBoard } from "@/components/TodayScheduleBoard";
import { getScheduleForDate } from "@/lib/data/repository";
import {
  buildOrganizationJsonLd,
  buildWebSiteJsonLd,
  getBrasiliaDateKey,
  getLatestDataTimestampIso,
} from "@/lib/domain/schedule";
import { buildPublicMetadata, SITE_URL } from "@/lib/seo/metadata";

async function getCachedTodaySchedule(dateKeyBrt: string) {
  "use cache";
  cacheTag("schedule", `schedule:${dateKeyBrt}`);
  cacheLife("minutes");
  const schedule = await getScheduleForDate(dateKeyBrt);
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
  const dateKeyBrt = getBrasiliaDateKey(new Date());
  const schedule = await getCachedTodaySchedule(dateKeyBrt);
  return buildPublicMetadata({
    title: `Jogos de Hoje (${schedule.dateLabelPtBr}): Onde Assistir Ao Vivo e Horários`,
    description: `Confira ${schedule.matches.length} partidas de hoje em horário de Brasília, descubra onde assistir oficialmente no Brasil (TV aberta, fechada, PPV e streaming) e monte sua maratona.`,
    canonicalPath: "/",
  });
}

async function HomeScheduleContent() {
  await connection();
  const dateKeyBrt = getBrasiliaDateKey(new Date());
  const schedule = await getCachedTodaySchedule(dateKeyBrt);
  const matchCountLabel =
    schedule.matches.length === 1
      ? "1 partida programada"
      : `${schedule.matches.length} partidas programadas`;

  return (
    <>
      <p className="mb-4 max-w-2xl text-sm text-muted">
        Hoje ({schedule.dateLabelPtBr}) há {matchCountLabel} no Brasil em
        horário de Brasília, com transmissão em TV aberta, fechada, PPV e
        streaming.
      </p>
      <TodayScheduleBoard
        matches={schedule.matches}
        dateLabelPtBr={schedule.dateLabelPtBr}
        generatedAtIso={schedule.generatedAtIso}
        lastUpdatedIso={schedule.lastUpdatedIso}
        hasError={schedule.hasError}
        isHomePage
      />
      {!schedule.hasError && (
        <HomeEditorialSection
          matches={schedule.matches}
          dateLabelPtBr={schedule.dateLabelPtBr}
        />
      )}
    </>
  );
}

export default async function HomePage() {
  const webSiteJsonLd = buildWebSiteJsonLd(SITE_URL);
  const organizationJsonLd = buildOrganizationJsonLd(SITE_URL);

  return (
    <SiteShell
      activePath="/"
      masthead={
        <div className="space-y-2">
          <h1 className="font-display text-[clamp(2.5rem,5.5vw,4.25rem)] font-extrabold leading-[0.95] tracking-[-0.03em] text-ink">
            Jogos de Hoje
          </h1>
          <p className="max-w-xl text-base text-muted">
            Descubra onde assistir cada partida ao vivo no Brasil e monte sua
            maratona em horário de Brasília.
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

      <Suspense
        fallback={
          <div className="rounded-lg border border-hairline bg-surface p-6 text-sm text-muted">
            Carregando programação de hoje...
          </div>
        }
      >
        <HomeScheduleContent />
      </Suspense>
    </SiteShell>
  );
}
