import type { Metadata } from "next";
import { cacheLife } from "next/cache";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { AnalyticsTracker } from "@/components/AnalyticsTracker";
import { BroadcastBadgeList } from "@/components/BroadcastBadge";
import { LocalDateLabel, LocalTime } from "@/components/LocalDateTime";
import { ShareMatchButton } from "@/components/ShareMatchButton";
import { SingleMatchMarkControl } from "@/components/SingleMatchMarkControl";
import { SiteShell } from "@/components/SiteShell";
import { getMatchBySlug, getUpcomingSchedule } from "@/lib/data/repository";
import { getChannelForBroadcast } from "@/lib/domain/channels";
import {
  buildBreadcrumbJsonLd,
  buildSingleMatchJsonLd,
  formatBrasiliaDateLabel,
  formatBrasiliaShortDate,
  formatBrasiliaTime,
  getEffectiveMatchStatus,
  getLatestDataTimestampIso,
  getMatchStatusLabel,
  getPlatformDisplay,
} from "@/lib/domain/schedule";
import type { Partida } from "@/lib/domain/types";
import { buildPublicMetadata, SITE_URL } from "@/lib/seo/metadata";

async function getCachedMatchData(slug: string) {
  "use cache";
  cacheLife("minutes");
  const now = new Date();
  const match = await getMatchBySlug(slug, now);
  if (!match) return null;

  const upcoming = await getUpcomingSchedule(14, now);
  const relatedMatches = upcoming
    .filter(
      (m) =>
        m.id !== match.id &&
        (m.homeTeam.slug === match.homeTeam.slug ||
          m.awayTeam.slug === match.homeTeam.slug ||
          m.homeTeam.slug === match.awayTeam.slug ||
          m.awayTeam.slug === match.awayTeam.slug)
    )
    .slice(0, 4);

  const generatedAtIso = now.toISOString();
  return {
    match,
    relatedMatches,
    generatedAtIso,
    lastUpdatedIso: getLatestDataTimestampIso([match], generatedAtIso),
  };
}

function formatConfirmedChannelsText(match: Partida): string {
  const confirmed = match.broadcasts.filter((b) => b.status === "confirmed");
  if (confirmed.length === 0) return "";
  const names = confirmed.map((b) => {
    if (b.channelName) return b.channelName;
    if (b.platform) return getPlatformDisplay(b.platform).name;
    return "canal oficial";
  });
  return Array.from(new Set(names)).join(", ");
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const data = await getCachedMatchData(slug);
  if (!data) return { title: "Partida não encontrada" };

  const { match } = data;
  const timeBrt = formatBrasiliaTime(match.effectiveKickoffAt);
  const shortDateBrt = formatBrasiliaShortDate(match.effectiveKickoffAt);
  const channelsText = formatConfirmedChannelsText(match);

  const title = `${match.homeTeam.name} x ${match.awayTeam.name}: Onde Assistir, Horário (${timeBrt}) e Data (${shortDateBrt})`;
  const description = channelsText
    ? `Saiba onde assistir ${match.homeTeam.name} x ${match.awayTeam.name} ao vivo (${channelsText}) pela ${match.competition.name}, às ${timeBrt} (horário de Brasília).`
    : `Saiba onde assistir ${match.homeTeam.name} x ${match.awayTeam.name} pela ${match.competition.name}, dia ${shortDateBrt} às ${timeBrt} (horário de Brasília).`;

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
  const data = await getCachedMatchData(slug);
  if (!data) notFound();

  const { match, relatedMatches, generatedAtIso, lastUpdatedIso } = data;
  const referenceDate = new Date(generatedAtIso);
  const effectiveStatus = getEffectiveMatchStatus(match, referenceDate);
  const statusLabel = getMatchStatusLabel(effectiveStatus);
  const hasScore = match.homeScore !== null && match.awayScore !== null;

  const matchTitle = `${match.homeTeam.name} x ${match.awayTeam.name}`;
  const sportsEventJsonLd = buildSingleMatchJsonLd(match, SITE_URL);
  const breadcrumbJsonLd = buildBreadcrumbJsonLd(
    [
      { name: "Início", path: "/" },
      {
        name: match.competition.name,
        path: `/competicoes/${match.competition.slug}`,
      },
      { name: matchTitle, path: `/jogos/${match.slug}` },
    ],
    SITE_URL
  );

  const dateLabelBrt = formatBrasiliaDateLabel(
    new Date(match.effectiveKickoffAt)
  );
  const timeLabelBrt = formatBrasiliaTime(match.effectiveKickoffAt);
  const channelsText = formatConfirmedChannelsText(match);

  const channelLinks = Array.from(
    new Map(
      match.broadcasts
        .map((b) => getChannelForBroadcast(b))
        .filter((c): c is NonNullable<typeof c> => Boolean(c))
        .map((c) => [c.path, c])
    ).values()
  );

  return (
    <>
      <AnalyticsTracker pageType="match" fixtureId={match.id} />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(sportsEventJsonLd) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbJsonLd) }}
      />

      <nav
        aria-label="Breadcrumb"
        className="mb-5 flex flex-wrap items-center gap-2 text-sm text-muted"
      >
        <Link href="/" className="hover:text-pitch hover:underline">
          Início
        </Link>
        <span aria-hidden="true">/</span>
        <Link
          href={`/competicoes/${match.competition.slug}`}
          className="hover:text-pitch hover:underline"
        >
          {match.competition.name}
        </Link>
        <span aria-hidden="true">/</span>
        <span className="font-medium text-ink">{matchTitle}</span>
      </nav>

      <article className="overflow-hidden rounded-lg border border-hairline bg-surface">
        <header className="pitch-masthead p-6 text-on-pitch sm:p-8">
          <div className="flex flex-wrap items-center justify-between gap-2 text-sm text-on-pitch-muted">
            <Link
              href={`/competicoes/${match.competition.slug}`}
              className="font-semibold text-on-pitch-muted transition-colors duration-150 hover:text-on-pitch hover:underline"
            >
              {match.competition.name}
              {match.roundName ? ` (${match.roundName})` : ""}
            </Link>
            <span className="font-semibold text-gold">{statusLabel}</span>
          </div>

          <h1 className="mt-4 font-display text-[clamp(2.25rem,5vw,3.75rem)] font-extrabold leading-[0.98] tracking-[-0.03em] text-on-pitch">
            <Link
              href={`/times/${match.homeTeam.slug}`}
              className="hover:underline"
            >
              {match.homeTeam.name}
            </Link>{" "}
            {hasScore ? (
              <span className="mx-1.5 text-gold tabular-nums">
                {match.homeScore} x {match.awayScore}
              </span>
            ) : (
              <span className="mx-1 font-sans text-2xl font-medium text-on-pitch-muted">
                x
              </span>
            )}{" "}
            <Link
              href={`/times/${match.awayTeam.slug}`}
              className="hover:underline"
            >
              {match.awayTeam.name}
            </Link>
          </h1>

          <p className="mt-3 text-base capitalize text-on-pitch-muted">
            <LocalDateLabel isoDate={match.effectiveKickoffAt} /> às{" "}
            <strong className="font-display text-2xl font-bold text-gold tabular-nums">
              <LocalTime isoDate={match.effectiveKickoffAt} />
            </strong>
            {match.venueName ? `, ${match.venueName}` : ""}
          </p>

          <p className="mt-2 text-xs text-on-pitch-muted tabular-nums">
            Atualizado às {formatBrasiliaTime(lastUpdatedIso)} (horário de
            Brasília)
          </p>
        </header>

        <div className="divide-y divide-hairline p-6 sm:p-8">
          <section className="space-y-3 pb-6">
            <h2 className="font-display text-2xl font-bold tracking-tight text-ink">
              Onde assistir oficialmente no Brasil
            </h2>
            <BroadcastBadgeList broadcasts={match.broadcasts} />
            {channelLinks.length > 0 && (
              <div className="flex flex-wrap items-center gap-2 pt-1 text-sm text-muted">
                <span>Ver grade completa:</span>
                {channelLinks.map((ch) => (
                  <Link
                    key={ch.path}
                    href={ch.path}
                    className="font-semibold text-pitch hover:underline"
                  >
                    Jogos na {ch.name}
                  </Link>
                ))}
              </div>
            )}
          </section>

          <section className="space-y-3 py-6">
            <h2 className="font-display text-xl font-bold tracking-tight text-ink">
              Ficha da partida
            </h2>
            <p className="text-sm leading-relaxed text-muted">
              <strong className="text-ink">{matchTitle}</strong>{" "}
              {effectiveStatus === "finished"
                ? `foi disputado em ${dateLabelBrt}, às ${timeLabelBrt} (horário de Brasília), pela ${match.competition.name}${match.roundName ? ` (${match.roundName})` : ""}`
                : `acontece em ${dateLabelBrt}, às ${timeLabelBrt} (horário de Brasília), pela ${match.competition.name}${match.roundName ? ` (${match.roundName})` : ""}`}
              {match.venueName ? `, no estádio ${match.venueName}` : ""}.{" "}
              {effectiveStatus === "finished" && hasScore
                ? `Placar final: ${match.homeTeam.name} ${match.homeScore} x ${match.awayScore} ${match.awayTeam.name}. `
                : ""}
              {channelsText
                ? `Transmissão oficial no Brasil: ${channelsText}.`
                : "A transmissão oficial no Brasil ainda aguarda confirmação."}
            </p>
            <div className="flex flex-wrap gap-4 text-sm font-semibold">
              <Link
                href={`/times/${match.homeTeam.slug}`}
                className="text-pitch hover:underline"
              >
                Todos os jogos do {match.homeTeam.name}
              </Link>
              <Link
                href={`/times/${match.awayTeam.slug}`}
                className="text-pitch hover:underline"
              >
                Todos os jogos do {match.awayTeam.name}
              </Link>
            </div>
          </section>

          <section className="space-y-3 py-6">
            <h2 className="font-display text-xl font-bold tracking-tight text-ink">
              Perguntas frequentes sobre {matchTitle}
            </h2>
            <dl className="space-y-3 text-sm">
              <div>
                <dt className="font-semibold text-ink">
                  Que horas é {matchTitle}?
                </dt>
                <dd className="mt-0.5 text-muted">
                  A partida{" "}
                  {effectiveStatus === "finished" ? "começou" : "começa"} às{" "}
                  {timeLabelBrt} (horário de Brasília) em {dateLabelBrt}.
                </dd>
              </div>
              <div>
                <dt className="font-semibold text-ink">
                  Onde assistir {matchTitle} ao vivo?
                </dt>
                <dd className="mt-0.5 text-muted">
                  {channelsText
                    ? `No Brasil, a transmissão oficial confirmada é por ${channelsText}.`
                    : "Os canais oficiais no Brasil ainda não foram confirmados para esta partida."}
                </dd>
              </div>
              <div>
                <dt className="font-semibold text-ink">
                  Qual a competição e o local do jogo?
                </dt>
                <dd className="mt-0.5 text-muted">
                  O confronto é válido pela {match.competition.name}
                  {match.roundName ? ` (${match.roundName})` : ""}
                  {match.venueName ? `, com mando no ${match.venueName}` : ""}.
                </dd>
              </div>
            </dl>
          </section>

          <div className="flex flex-wrap items-center gap-3 pt-6">
            <SingleMatchMarkControl fixtureId={match.id} />
            <ShareMatchButton
              matchTitle={matchTitle}
              competitionName={match.competition.name}
            />
          </div>
        </div>
      </article>

      {relatedMatches.length > 0 && (
        <section
          aria-label="Próximos jogos relacionados"
          className="mt-8 space-y-3"
        >
          <h2 className="font-display text-xl font-bold tracking-tight text-ink">
            Próximos jogos de {match.homeTeam.name} e {match.awayTeam.name}
          </h2>
          <ul className="divide-y divide-hairline overflow-hidden rounded-lg border border-hairline bg-surface">
            {relatedMatches.map((rel) => (
              <li
                key={rel.id}
                className="flex items-center justify-between gap-3 px-4 py-3 text-sm"
              >
                <div className="min-w-0">
                  <Link
                    href={`/jogos/${rel.slug}`}
                    className="font-semibold text-ink hover:text-pitch hover:underline"
                  >
                    {rel.homeTeam.name} x {rel.awayTeam.name}
                  </Link>
                  <p className="text-xs text-muted">
                    {rel.competition.name} ·{" "}
                    {formatBrasiliaShortDate(rel.effectiveKickoffAt)} às{" "}
                    {formatBrasiliaTime(rel.effectiveKickoffAt)}
                  </p>
                </div>
                <Link
                  href={`/jogos/${rel.slug}`}
                  className="shrink-0 font-semibold text-pitch hover:underline"
                >
                  Onde assistir
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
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
          <div className="py-12 text-base text-muted">
            Carregando detalhes da partida...
          </div>
        }
      >
        <MatchDetailContent params={params} />
      </Suspense>
    </SiteShell>
  );
}
