import type { Metadata } from "next";
import { cacheLife } from "next/cache";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { SiteShell } from "@/components/SiteShell";
import { TodayScheduleBoard } from "@/components/TodayScheduleBoard";
import {
  getCompetitionBySlug,
  getUpcomingSchedule,
} from "@/lib/data/repository";
import { buildSportsEventJsonLd, filterMatches } from "@/lib/domain/schedule";
import { buildPublicMetadata, SITE_URL } from "@/lib/seo/metadata";

async function getCachedCompetitionData(slug: string) {
  "use cache";
  cacheLife("minutes");
  const now = new Date();
  const [competition, upcoming] = await Promise.all([
    getCompetitionBySlug(slug),
    getUpcomingSchedule(7, now),
  ]);
  if (!competition) return null;

  return {
    competition,
    matches: filterMatches(upcoming, { competitionSlug: slug }, now),
    generatedAtIso: now.toISOString(),
  };
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const data = await getCachedCompetitionData(slug);
  if (!data) {
    return { title: "Competição não encontrada" };
  }

  return buildPublicMetadata({
    title: `${data.competition.name} — Jogos e Onde Assistir no YouTube e Disney+`,
    description: `Agenda de partidas da competição ${data.competition.name} em horário de Brasília com transmissões oficiais no Brasil.`,
    canonicalPath: `/competicoes/${data.competition.slug}`,
  });
}

async function CompetitionContent({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const data = await getCachedCompetitionData(slug);
  if (!data) notFound();

  const jsonLd = buildSportsEventJsonLd(
    data.matches,
    SITE_URL,
    `${data.competition.name} — Rodada na Tela`
  );

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />

      <div className="mb-6">
        <p className="text-xs font-semibold uppercase tracking-wider text-emerald-400">
          Competição · {data.competition.country}
        </p>
        <h1 className="mt-1 text-3xl font-extrabold tracking-tight text-white sm:text-4xl">
          {data.competition.name}
        </h1>
        <p className="mt-1.5 text-sm text-zinc-400">
          Próximas partidas em horário de Brasília e disponibilidade no YouTube
          aberto e Disney+.
        </p>
      </div>

      <TodayScheduleBoard
        matches={data.matches}
        dateLabelPtBr="Próximos dias"
        generatedAtIso={data.generatedAtIso}
        showHero={false}
        hideCompetitionFilter
      />
    </>
  );
}

export default function CompetitionPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  return (
    <SiteShell>
      <Suspense
        fallback={
          <div className="py-12 text-sm text-zinc-400">
            Carregando partidas da competição...
          </div>
        }
      >
        <CompetitionContent params={params} />
      </Suspense>
    </SiteShell>
  );
}
