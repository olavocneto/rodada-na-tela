import type { Metadata } from "next";
import { cacheLife } from "next/cache";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { SiteShell } from "@/components/SiteShell";
import { TodayScheduleBoard } from "@/components/TodayScheduleBoard";
import {
  getCompetitionBySlug,
  getUpcomingSchedule,
} from "@/lib/data/repository";
import {
  buildBreadcrumbJsonLd,
  filterMatches,
  getLatestDataTimestampIso,
} from "@/lib/domain/schedule";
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

  const matches = filterMatches(upcoming, { competitionSlug: slug }, now);
  const generatedAtIso = now.toISOString();

  return {
    competition,
    matches,
    generatedAtIso,
    lastUpdatedIso: getLatestDataTimestampIso(matches, generatedAtIso),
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
    title: `${data.competition.name}: Jogos e Onde Assistir Ao Vivo`,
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

  const breadcrumbJsonLd = buildBreadcrumbJsonLd(
    [
      { name: "Início", path: "/" },
      {
        name: data.competition.name,
        path: `/competicoes/${data.competition.slug}`,
      },
    ],
    SITE_URL
  );

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbJsonLd) }}
      />

      <nav
        aria-label="Breadcrumb"
        className="mb-4 flex items-center gap-2 text-sm text-muted"
      >
        <Link href="/" className="hover:text-pitch hover:underline">
          Início
        </Link>
        <span aria-hidden="true">/</span>
        <span className="font-medium text-ink">{data.competition.name}</span>
      </nav>

      <div className="mb-6 space-y-2 border-b border-hairline pb-5">
        <h1 className="font-display text-[clamp(2.25rem,5vw,3.75rem)] font-extrabold leading-[0.98] tracking-[-0.03em] text-ink">
          {data.competition.name}
        </h1>
        <p className="max-w-xl text-base text-muted">
          Próximas partidas ({data.competition.country}) em horário de Brasília
          com transmissões oficiais no Brasil.
        </p>
      </div>

      <TodayScheduleBoard
        matches={data.matches}
        dateLabelPtBr="Próximos dias"
        generatedAtIso={data.generatedAtIso}
        lastUpdatedIso={data.lastUpdatedIso}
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
          <div className="py-12 text-base text-muted">
            Carregando partidas da competição...
          </div>
        }
      >
        <CompetitionContent params={params} />
      </Suspense>
    </SiteShell>
  );
}
