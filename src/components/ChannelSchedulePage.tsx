import type { Metadata } from "next";
import { cacheLife, cacheTag } from "next/cache";
import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { SiteShell } from "@/components/SiteShell";
import { TodayScheduleBoard } from "@/components/TodayScheduleBoard";
import { getUpcomingScheduleResult } from "@/lib/data/repository";
import {
  type ChannelId,
  filterMatchesByChannel,
  getChannelById,
} from "@/lib/domain/channels";
import {
  buildBreadcrumbJsonLd,
  buildSportsEventJsonLd,
  getBrasiliaDateKey,
  getLatestDataTimestampIso,
} from "@/lib/domain/schedule";
import { buildPublicMetadata, SITE_URL } from "@/lib/seo/metadata";

async function getCachedChannelSchedule(
  channelId: ChannelId,
  todayKeyBrt: string
) {
  "use cache";
  cacheTag("schedule", `schedule:${todayKeyBrt}`, `channel:${channelId}`);
  cacheLife("minutes");
  const now = new Date(`${todayKeyBrt}T12:00:00-03:00`);
  const upcomingResult = await getUpcomingScheduleResult(7, now);
  const matches = filterMatchesByChannel(upcomingResult.matches, channelId);
  const generatedAtIso = new Date().toISOString();
  return {
    matches,
    hasError: upcomingResult.hasError,
    generatedAtIso,
    lastUpdatedIso: getLatestDataTimestampIso(matches, generatedAtIso),
  };
}

export async function buildChannelMetadata(
  channelId: ChannelId
): Promise<Metadata> {
  await connection();
  const channel = getChannelById(channelId);
  const todayKeyBrt = getBrasiliaDateKey(new Date());
  const schedule = await getCachedChannelSchedule(channelId, todayKeyBrt);
  const countPrefix =
    schedule.matches.length > 0
      ? `Veja ${schedule.matches.length} ${schedule.matches.length === 1 ? "partida" : "partidas"}: `
      : "";

  return buildPublicMetadata({
    title: `${channel.name}: Jogos e Como Assistir`,
    description: `${countPrefix}${channel.description}`,
    canonicalPath: channel.path,
  });
}

async function ChannelScheduleContent({ channelId }: { channelId: ChannelId }) {
  await connection();
  const channel = getChannelById(channelId);
  const todayKeyBrt = getBrasiliaDateKey(new Date());
  const schedule = await getCachedChannelSchedule(channelId, todayKeyBrt);

  const competitionsInChannel = Array.from(
    new Map(
      schedule.matches.map((m) => [
        m.competition.slug,
        { slug: m.competition.slug, name: m.competition.name },
      ])
    ).values()
  ).sort((a, b) => a.name.localeCompare(b.name, "pt-BR"));

  const sportsEventJsonLd = buildSportsEventJsonLd(
    schedule.matches,
    SITE_URL,
    `${channel.h1} — Rodada na Tela`
  );
  const matchCountSummary =
    schedule.matches.length === 1
      ? `1 partida confirmada em ${channel.name} nos próximos 7 dias`
      : `${schedule.matches.length} partidas confirmadas em ${channel.name} nos próximos 7 dias`;

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(sportsEventJsonLd) }}
      />
      <nav
        aria-label="Breadcrumb"
        className="mb-4 flex items-center gap-2 text-sm text-muted"
      >
        <Link href="/" className="hover:text-pitch hover:underline">
          Início
        </Link>
        <span aria-hidden="true">/</span>
        <span className="font-medium text-ink">{channel.name}</span>
      </nav>

      <section
        aria-label={`Informações sobre ${channel.name}`}
        className="mb-6 space-y-4 rounded-lg border border-hairline bg-surface p-5 text-sm"
      >
        <p className="leading-relaxed text-muted">
          {schedule.matches.length > 0
            ? `${matchCountSummary} (horário de Brasília). ${channel.about}`
            : channel.about}
        </p>

        <dl className="grid gap-4 border-t border-hairline pt-4 sm:grid-cols-3">
          <div>
            <dt className="text-xs font-semibold tracking-wider text-muted uppercase">
              Plataforma e acesso
            </dt>
            <dd className="mt-1 font-medium text-ink">
              {channel.platformLabel}
            </dd>
          </div>
          <div>
            <dt className="text-xs font-semibold tracking-wider text-muted uppercase">
              Como assistir
            </dt>
            <dd className="mt-1 text-muted">{channel.howToWatch}</dd>
          </div>
          <div>
            <dt className="text-xs font-semibold tracking-wider text-muted uppercase">
              Disponibilidade
            </dt>
            <dd className="mt-1 text-muted">{channel.availabilityNote}</dd>
          </div>
        </dl>

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-hairline pt-4">
          {competitionsInChannel.length > 0 ? (
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-semibold tracking-wider text-muted uppercase">
                Competições com jogos aqui:
              </span>
              {competitionsInChannel.map((comp) => (
                <Link
                  key={comp.slug}
                  href={`/competicoes/${comp.slug}`}
                  className="rounded border border-hairline bg-subtle px-2.5 py-1 text-xs font-medium text-ink hover:border-pitch hover:text-pitch"
                >
                  {comp.name}
                </Link>
              ))}
            </div>
          ) : (
            <span className="text-xs text-muted">
              Competições exibidas conforme confirmação oficial na agenda.
            </span>
          )}

          {channel.officialUrl && (
            <a
              href={channel.officialUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 text-xs font-semibold text-pitch underline underline-offset-4 hover:text-pitch-hover"
            >
              Acessar site oficial de {channel.name}
            </a>
          )}
        </div>
      </section>

      <TodayScheduleBoard
        matches={schedule.matches}
        dateLabelPtBr="Próximos dias"
        generatedAtIso={schedule.generatedAtIso}
        lastUpdatedIso={schedule.lastUpdatedIso}
        hasError={schedule.hasError}
        hidePlatformFilter
      />
    </>
  );
}

export async function ChannelSchedulePage({
  channelId,
}: {
  channelId: ChannelId;
}) {
  const channel = getChannelById(channelId);
  const breadcrumbJsonLd = buildBreadcrumbJsonLd(
    [
      { name: "Início", path: "/" },
      { name: channel.h1, path: channel.path },
    ],
    SITE_URL
  );

  return (
    <SiteShell
      activePath={channel.path}
      masthead={
        <div className="space-y-2">
          <h1 className="font-display text-[clamp(2.5rem,5.5vw,4.25rem)] font-extrabold leading-[0.95] tracking-[-0.03em] text-ink">
            {channel.h1}
          </h1>
          <p className="max-w-xl text-base text-muted">{channel.subtitle}</p>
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
            Carregando programação do canal...
          </div>
        }
      >
        <ChannelScheduleContent channelId={channelId} />
      </Suspense>
    </SiteShell>
  );
}
