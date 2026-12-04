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

      <div className="mb-6">
        <Link
          href="/"
          className="text-xs font-semibold text-zinc-400 hover:text-emerald-300"
        >
          ← Voltar para jogos de hoje
        </Link>
      </div>

      <article className="space-y-6 rounded-2xl border border-zinc-800 bg-zinc-900/70 p-6 sm:p-8">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-zinc-400">
          <Link
            href={`/competicoes/${match.competition.slug}`}
            className="font-semibold text-emerald-400 hover:underline"
          >
            {match.competition.name}
            {match.roundName ? ` · ${match.roundName}` : ""}
          </Link>
          <span>{getMatchStatusLabel(match.effectiveStatus)}</span>
        </div>

        <div>
          <h1 className="text-3xl font-extrabold tracking-tight text-white sm:text-4xl">
            {match.homeTeam.name}{" "}
            <span className="text-emerald-400">x</span> {match.awayTeam.name}
          </h1>
          <p className="mt-2 text-sm capitalize text-zinc-300">
            {formatBrasiliaDateLabel(kickoffDate)} às{" "}
            <strong className="font-mono text-white">
              {formatBrasiliaTime(match.effectiveKickoffAt)}
            </strong>{" "}
            (horário de Brasília)
            {match.venueName ? ` · ${match.venueName}` : ""}
          </p>
        </div>

        <div className="space-y-3 rounded-xl border border-zinc-800 bg-zinc-950/60 p-4">
          <p className="text-xs font-semibold uppercase tracking-wider text-zinc-400">
            Transmissão oficial no Brasil (YouTube aberto e Disney+)
          </p>
          <div className="flex flex-wrap items-center gap-3">
            <BroadcastBadge broadcast={primaryBroadcast} />
            {primaryBroadcast?.status === "confirmed" &&
              primaryBroadcast.officialUrl && (
                <OfficialWatchLink
                  href={primaryBroadcast.officialUrl}
                  fixtureId={match.id}
                  platform={primaryBroadcast.platform}
                  placement="detail"
                  label="Assistir no canal oficial ↗"
                  className="inline-flex items-center rounded-xl border border-zinc-700 bg-zinc-900 px-4 py-2 text-xs font-semibold text-white hover:border-emerald-500/50"
                />
              )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3 pt-2">
          <SingleMatchMarkControl fixtureId={match.id} />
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
          <div className="py-12 text-sm text-zinc-400">
            Carregando detalhes da partida...
          </div>
        }
      >
        <MatchDetailContent params={params} />
      </Suspense>
    </SiteShell>
  );
}
