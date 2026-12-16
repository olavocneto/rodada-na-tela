import type { Metadata } from "next";
import { cacheLife, cacheTag } from "next/cache";
import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { SiteShell } from "@/components/SiteShell";
import { TodayScheduleBoard } from "@/components/TodayScheduleBoard";
import {
  getCompetitionBySlug,
  getUpcomingScheduleResult,
} from "@/lib/data/repository";
import {
  getChannelForBroadcast,
  type ChannelDefinition,
} from "@/lib/domain/channels";
import {
  getCompetitionProfile,
  translateCountryToPtBr,
} from "@/lib/domain/competition-profiles";
import {
  buildBreadcrumbJsonLd,
  filterMatches,
  getBrasiliaDateKey,
  getLatestDataTimestampIso,
  getPlatformDisplay,
} from "@/lib/domain/schedule";
import { buildPublicMetadata, SITE_URL } from "@/lib/seo/metadata";

async function getCachedCompetitionData(slug: string, todayKeyBrt: string) {
  "use cache";
  cacheTag("schedule", `schedule:${todayKeyBrt}`, `competition:${slug}`);
  cacheLife("minutes");
  const now = new Date(`${todayKeyBrt}T12:00:00-03:00`);
  const [competition, upcomingResult] = await Promise.all([
    getCompetitionBySlug(slug),
    getUpcomingScheduleResult(7, now),
  ]);
  if (!competition) return null;

  const matches = filterMatches(
    upcomingResult.matches,
    { competitionSlug: slug },
    now
  );
  const generatedAtIso = new Date().toISOString();

  return {
    competition,
    matches,
    hasError: upcomingResult.hasError,
    generatedAtIso,
    lastUpdatedIso: getLatestDataTimestampIso(matches, generatedAtIso),
  };
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  await connection();
  const { slug } = await params;
  const todayKeyBrt = getBrasiliaDateKey(new Date());
  const data = await getCachedCompetitionData(slug, todayKeyBrt);
  if (!data) {
    return { title: "Competição não encontrada" };
  }

  return buildPublicMetadata({
    title: `${data.competition.name}: Jogos e Onde Assistir`,
    description: `Agenda de partidas da competição ${data.competition.name} em horário de Brasília com transmissões oficiais no Brasil.`,
    canonicalPath: `/competicoes/${data.competition.slug}`,
  });
}

async function CompetitionContent({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  await connection();
  const { slug } = await params;
  const todayKeyBrt = getBrasiliaDateKey(new Date());
  const data = await getCachedCompetitionData(slug, todayKeyBrt);
  if (!data) notFound();

  const profile = getCompetitionProfile(data.competition);
  const countryPtBr = translateCountryToPtBr(data.competition.country);

  // Canais reais com transmissões confirmadas nas partidas desta competição
  const relatedChannelsMap = new Map<string, ChannelDefinition>();
  for (const match of data.matches) {
    for (const broadcast of match.broadcasts) {
      const ch = getChannelForBroadcast(broadcast);
      if (ch) relatedChannelsMap.set(ch.id, ch);
    }
  }
  const relatedChannels = Array.from(relatedChannelsMap.values());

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

      <div className="mb-6 space-y-4 border-b border-hairline pb-6">
        <div className="space-y-2">
          <h1 className="font-display text-[clamp(2.25rem,5vw,3.75rem)] font-extrabold leading-[0.98] tracking-[-0.03em] text-ink">
            {data.competition.name}
          </h1>
          <p className="max-w-2xl text-base text-muted">{profile.overview}</p>
        </div>

        <dl className="grid gap-3 rounded-lg border border-hairline bg-surface p-4 text-sm sm:grid-cols-3">
          <div>
            <dt className="text-xs font-semibold tracking-wider text-muted uppercase">
              Abrangência
            </dt>
            <dd className="mt-0.5 font-medium text-ink">{countryPtBr}</dd>
          </div>
          {profile.formatSummary && (
            <div>
              <dt className="text-xs font-semibold tracking-wider text-muted uppercase">
                Formato
              </dt>
              <dd className="mt-0.5 font-medium text-ink">
                {profile.formatSummary}
              </dd>
            </div>
          )}
          <div>
            <dt className="text-xs font-semibold tracking-wider text-muted uppercase">
              Onde assistir
            </dt>
            <dd className="mt-0.5 text-ink">
              {relatedChannels.length > 0 ? (
                <span className="flex flex-wrap gap-1.5">
                  {relatedChannels.map((ch) => (
                    <Link
                      key={ch.id}
                      href={ch.path}
                      className="font-semibold text-pitch hover:underline"
                    >
                      {ch.name}
                    </Link>
                  ))}
                </span>
              ) : data.competition.defaultChannelName ? (
                <span>
                  {data.competition.defaultChannelName}
                  {data.competition.defaultPlatform
                    ? ` (${getPlatformDisplay(data.competition.defaultPlatform).accessLabel})`
                    : ""}
                </span>
              ) : (
                <span className="text-muted">
                  Varia conforme a partida na agenda
                </span>
              )}
            </dd>
          </div>
        </dl>
      </div>

      <TodayScheduleBoard
        matches={data.matches}
        dateLabelPtBr="Próximos dias"
        generatedAtIso={data.generatedAtIso}
        lastUpdatedIso={data.lastUpdatedIso}
        hasError={data.hasError}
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
