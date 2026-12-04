import type { Metadata } from "next";
import { cacheLife } from "next/cache";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { AnalyticsTracker } from "@/components/AnalyticsTracker";
import { BroadcastBadge } from "@/components/BroadcastBadge";
import { OfficialWatchLink } from "@/components/OfficialWatchLink";
import { SingleMatchMarkControl } from "@/components/SingleMatchMarkControl";
import { SiteShell } from "@/components/SiteShell";
import { getMatchBySlug } from "@/lib/data/repository";
import {
  buildSingleMatchJsonLd,
  formatBrasiliaDateLabel,
  formatBrasiliaTime,
  getMatchStatusLabel,
  getPrimaryBroadcast,
} from "@/lib/domain/schedule";
import { buildPublicMetadata, SITE_URL } from "@/lib/seo/metadata";

async function getCachedMatch(slug: string) {
  "use cache";
  cacheLife("minutes");
  return getMatchBySlug(slug);
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const match = await getCachedMatch(slug);
  if (!match) return { title: "Partida não encontrada" };

  const title = `${match.homeTeam.name} x ${match.awayTeam.name} — Onde Assistir e Horário (${formatBrasiliaTime(match.effectiveKickoffAt)})`;
  const description = `Saiba onde assistir ${match.homeTeam.name} x ${match.awayTeam.name} pela ${match.competition.name} em horário de Brasília (YouTube aberto e Disney+) e marque a partida na sua maratona.`;

  return buildPublicMetadata({
    title,
    description,
    canonicalPath: `/jogos/${match.slug}`,
  });
}

async function MatchDetailContent({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const match = await getCachedMatch(slug);
  if (!match) notFound();

  const jsonLd = buildSingleMatchJsonLd(match, SITE_URL);
  const primaryBroadcast = getPrimaryBroadcast(match.broadcasts);
  const kickoffDate = new Date(match.effectiveKickoffAt);

  return (
    <>
      <AnalyticsTracker pageType="match" fixtureId={match.id} />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />

      <div className="mb-5">
        <Link
          href="/"
          className="text-xs font-semibold text-[#4B5563] hover:text-[#0F3D2E] hover:underline"
        >
          Voltar para jogos de hoje
        </Link>
      </div>

      <article className="overflow-hidden rounded-lg border border-[#E4E7EC] bg-white">
        {/* Cabeçalho Placar Verde-Gramado */}
        <header className="bg-[#0F3D2E] p-6 text-white sm:p-8">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-white/80">
            <Link
              href={`/competicoes/${match.competition.slug}`}
              className="font-semibold hover:text-white hover:underline"
            >
              {match.competition.name}
              {match.roundName ? ` (${match.roundName})` : ""}
            </Link>
            <span className="rounded bg-white/15 px-2 py-0.5 font-medium text-white">
              {getMatchStatusLabel(match.effectiveStatus)}
            </span>
          </div>

          <h1 className="mt-4 font-display text-4xl font-extrabold tracking-tight text-white sm:text-5xl">
            {match.homeTeam.name} x {match.awayTeam.name}
          </h1>

          <p className="mt-3 text-sm capitalize text-white/90">
            {formatBrasiliaDateLabel(kickoffDate)} às{" "}
            <strong className="font-display text-lg font-bold text-white tabular-nums">
              {formatBrasiliaTime(match.effectiveKickoffAt)}
            </strong>{" "}
            (horário de Brasília)
            {match.venueName ? `, ${match.venueName}` : ""}
          </p>
        </header>

        <div className="space-y-6 p-6 sm:p-8">
          <section className="space-y-3 rounded-md border border-[#E4E7EC] bg-[#F9FAFB] p-4">
            <h2 className="text-xs font-semibold text-[#374151]">
              Onde assistir oficialmente no Brasil (YouTube aberto e Disney+)
            </h2>
            <div className="flex flex-wrap items-center gap-3">
              <BroadcastBadge broadcast={primaryBroadcast} />
              {primaryBroadcast?.status === "confirmed" &&
                primaryBroadcast.officialUrl && (
                  <OfficialWatchLink
                    href={primaryBroadcast.officialUrl}
                    fixtureId={match.id}
                    platform={primaryBroadcast.platform}
                    placement="detail"
                    label="Assistir no canal oficial"
                    className="rounded-md bg-[#0F3D2E] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#14533E]"
                  />
                )}
            </div>
          </section>

          <div className="flex flex-wrap items-center gap-3">
            <SingleMatchMarkControl fixtureId={match.id} />
          </div>
        </div>
      </article>
    </>
  );
}

export default function MatchDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  return (
    <SiteShell>
      <Suspense
        fallback={
          <div className="py-12 text-sm text-[#4B5563]">
            Carregando detalhes da partida...
          </div>
        }
      >
        <MatchDetailContent params={params} />
      </Suspense>
    </SiteShell>
  );
}
