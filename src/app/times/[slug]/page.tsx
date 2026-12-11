import type { Metadata } from "next";
import { cacheLife } from "next/cache";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { LocalShortDate, LocalTime } from "@/components/LocalDateTime";
import { SiteShell } from "@/components/SiteShell";
import { TodayScheduleBoard } from "@/components/TodayScheduleBoard";
import { getTeamSchedule } from "@/lib/data/repository";
import {
  buildBreadcrumbJsonLd,
  formatBrasiliaTime,
  getLatestDataTimestampIso,
} from "@/lib/domain/schedule";
import { buildPublicMetadata, SITE_URL } from "@/lib/seo/metadata";

async function getCachedTeamSchedule(slug: string) {
  "use cache";
  cacheLife("minutes");
  const now = new Date();
  const data = await getTeamSchedule(slug, now);
  if (!data) return null;

  const generatedAtIso = now.toISOString();
  return {
    ...data,
    generatedAtIso,
    lastUpdatedIso: getLatestDataTimestampIso(data.allMatches, generatedAtIso),
  };
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const data = await getCachedTeamSchedule(slug);
  if (!data) {
    return { title: "Time não encontrado" };
  }

  const hasMatches =
    data.upcomingMatches.length > 0 || data.recentMatches.length > 0;

  return buildPublicMetadata({
    title: `Jogos do ${data.team.name}: Próximos Jogos e Onde Assistir`,
    description: `Confira a agenda de próximos jogos do ${data.team.name}, horários em Brasília, resultados recentes e onde assistir ao vivo no Brasil.`,
    canonicalPath: `/times/${data.team.slug}`,
    noIndex: !hasMatches,
  });
}

async function TeamContent({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const data = await getCachedTeamSchedule(slug);
  if (!data) notFound();

  const breadcrumbJsonLd = buildBreadcrumbJsonLd(
    [
      { name: "Início", path: "/" },
      { name: data.team.name, path: `/times/${data.team.slug}` },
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
        <span className="font-medium text-ink">{data.team.name}</span>
      </nav>

      <div className="mb-6 space-y-2 border-b border-hairline pb-5">
        <h1 className="font-display text-[clamp(2.25rem,5vw,3.75rem)] font-extrabold leading-[0.98] tracking-[-0.03em] text-ink">
          Jogos do {data.team.name}
        </h1>
        <p className="max-w-xl text-base text-muted">
          Próximos jogos, horários em Brasília e onde assistir ao vivo no
          Brasil.
        </p>
        <p className="text-xs text-muted tabular-nums">
          Atualizado às {formatBrasiliaTime(data.lastUpdatedIso)} (horário de
          Brasília)
        </p>
      </div>

      {data.upcomingMatches.length > 0 ? (
        <TodayScheduleBoard
          matches={data.upcomingMatches}
          dateLabelPtBr="Próximos jogos"
          generatedAtIso={data.generatedAtIso}
          lastUpdatedIso={data.lastUpdatedIso}
        />
      ) : (
        <div className="space-y-4 rounded-lg border border-hairline bg-surface p-6 sm:p-8">
          <p className="text-base font-semibold text-ink">
            Nenhuma partida agendada para {data.team.name} nos próximos dias.
          </p>
          <Link
            href="/"
            className="inline-flex items-center rounded-md bg-pitch px-4 py-2.5 text-sm font-semibold text-on-pitch transition-colors duration-150 hover:bg-pitch-hover"
          >
            Ver jogos de hoje
          </Link>
        </div>
      )}

      {data.recentMatches.length > 0 && (
        <section
          aria-label={`Últimos resultados do ${data.team.name}`}
          className="mt-10 space-y-4"
        >
          <h2 className="font-display text-2xl font-bold tracking-tight text-ink">
            Últimos resultados do {data.team.name}
          </h2>
          <ul className="divide-y divide-hairline overflow-hidden rounded-lg border border-hairline bg-surface">
            {data.recentMatches.map((match) => {
              const hasScore =
                match.homeScore !== null && match.awayScore !== null;

              return (
                <li
                  key={match.id}
                  className="flex flex-col justify-between gap-2 px-4 py-3.5 sm:flex-row sm:items-center"
                >
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2 text-xs text-muted">
                      <span className="tabular-nums">
                        <LocalShortDate isoDate={match.effectiveKickoffAt} /> ·{" "}
                        <LocalTime isoDate={match.effectiveKickoffAt} />
                      </span>
                      <span aria-hidden="true">/</span>
                      <Link
                        href={`/competicoes/${match.competition.slug}`}
                        className="hover:text-pitch hover:underline"
                      >
                        {match.competition.name}
                      </Link>
                      <span aria-hidden="true">/</span>
                      <span>Encerrada</span>
                    </div>
                    <Link
                      href={`/jogos/${match.slug}`}
                      className="block font-display text-lg font-bold text-ink hover:text-pitch"
                    >
                      {match.homeTeam.name}{" "}
                      {hasScore ? (
                        <span className="mx-1 text-pitch tabular-nums">
                          {match.homeScore} x {match.awayScore}
                        </span>
                      ) : (
                        <span className="mx-1 font-sans text-sm font-medium text-muted">
                          x
                        </span>
                      )}{" "}
                      {match.awayTeam.name}
                    </Link>
                  </div>

                  <Link
                    href={`/jogos/${match.slug}`}
                    className="shrink-0 text-sm font-semibold text-pitch hover:underline"
                  >
                    Ver detalhes
                  </Link>
                </li>
              );
            })}
          </ul>
        </section>
      )}
    </>
  );
}

export default function TeamPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  return (
    <SiteShell>
      <Suspense
        fallback={
          <div className="py-12 text-base text-muted">
            Carregando agenda do time...
          </div>
        }
      >
        <TeamContent params={params} />
      </Suspense>
    </SiteShell>
  );
}
