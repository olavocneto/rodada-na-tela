import Link from "next/link";
import { CHANNELS } from "@/lib/domain/channels";
import {
  formatBrasiliaTime,
  getPlatformDisplay,
  getPrimaryBroadcast,
  isMatchFinished,
} from "@/lib/domain/schedule";
import type { Partida, Plataforma } from "@/lib/domain/types";

interface HomeEditorialSectionProps {
  matches: Partida[];
  dateLabelPtBr: string;
}

export function HomeEditorialSection({
  matches,
  dateLabelPtBr,
}: HomeEditorialSectionProps) {
  const now = new Date();
  const activeMatches = matches.filter((m) => !isMatchFinished(m, now));
  const baseMatches = activeMatches.length > 0 ? activeMatches : matches;

  // Destaques do dia: prioriza partidas com transmissão confirmada
  const highlights = [...baseMatches]
    .sort((a, b) => {
      const aConfirmed = a.broadcasts.some((br) => br.status === "confirmed")
        ? 1
        : 0;
      const bConfirmed = b.broadcasts.some((br) => br.status === "confirmed")
        ? 1
        : 0;
      if (aConfirmed !== bConfirmed) return bConfirmed - aConfirmed;
      return (
        new Date(a.effectiveKickoffAt).getTime() -
        new Date(b.effectiveKickoffAt).getTime()
      );
    })
    .slice(0, 4);

  // Jogos gratuitos confirmados (YouTube ou TV Aberta)
  const freeMatches = baseMatches.filter((m) =>
    m.broadcasts.some(
      (b) =>
        b.status === "confirmed" &&
        (b.platform === "youtube" || b.platform === "tv_aberta")
    )
  );

  // Plataformas com transmissão confirmada hoje
  const platformCounts = new Map<Plataforma, number>();
  for (const m of baseMatches) {
    const seen = new Set<Plataforma>();
    for (const b of m.broadcasts) {
      if (b.status === "confirmed" && b.platform && !seen.has(b.platform)) {
        seen.add(b.platform);
        platformCounts.set(b.platform, (platformCounts.get(b.platform) ?? 0) + 1);
      }
    }
  }

  // Canais com partidas confirmadas hoje
  const activeChannels = CHANNELS.map((channel) => ({
    channel,
    count: baseMatches.filter((m) =>
      m.broadcasts.some(
        (b) => b.status === "confirmed" && channel.matchBroadcast(b)
      )
    ).length,
  })).filter((item) => item.count > 0);

  // Competições presentes na agenda de hoje
  const competitionMap = new Map<
    string,
    { slug: string; name: string; count: number }
  >();
  for (const m of matches) {
    const existing = competitionMap.get(m.competition.slug);
    if (existing) {
      existing.count += 1;
    } else {
      competitionMap.set(m.competition.slug, {
        slug: m.competition.slug,
        name: m.competition.name,
        count: 1,
      });
    }
  }
  const competitionsToday = Array.from(competitionMap.values()).sort((a, b) =>
    a.name.localeCompare(b.name, "pt-BR")
  );

  return (
    <section
      aria-label="Guia editorial da programação de hoje"
      className="mt-12 space-y-10 border-t border-hairline pt-10"
    >
      {/* Introdução */}
      <div className="grid gap-6 md:grid-cols-2">
        <div className="space-y-3">
          <h2 className="font-display text-2xl font-extrabold tracking-tight text-ink">
            O que é o Rodada na Tela
          </h2>
          <p className="text-sm leading-relaxed text-muted">
            O Rodada na Tela organiza a programação diária do futebol exibido no
            Brasil em horário de Brasília. Em vez de procurar em várias grades
            separadas, você confere rapidamente quais partidas acontecem em{" "}
            <span className="font-medium text-ink">{dateLabelPtBr}</span>, em
            qual canal ou plataforma oficial cada confronto será transmitido e se
            a exibição é gratuita ou por assinatura.
          </p>
        </div>

        {/* Como funciona */}
        <div className="space-y-3 rounded-lg border border-hairline bg-surface p-5">
          <h2 className="font-display text-2xl font-extrabold tracking-tight text-ink">
            Como consultar a programação
          </h2>
          <ol className="space-y-2 text-sm leading-relaxed text-muted">
            <li>
              <strong className="text-ink">1. Filtre por canal ou clube:</strong>{" "}
              use a busca ou as abas rápidas para encontrar partidas gratuitas,
              ao vivo agora ou de uma competição específica.
            </li>
            <li>
              <strong className="text-ink">2. Confira o estado da transmissão:</strong>{" "}
              indicamos quando a exibição está confirmada e quando ainda aguarda
              confirmação oficial.
            </li>
            <li>
              <strong className="text-ink">3. Monte sua maratona:</strong>{" "}
              marque as partidas que pretende assistir para visualizar intervalos
              e possíveis sobreposições de horário na sua sequência do dia.
            </li>
          </ol>
        </div>
      </div>

      {/* Destaques do dia */}
      {highlights.length > 0 && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="font-display text-2xl font-extrabold tracking-tight text-ink">
              Destaques do dia
            </h2>
            <Link
              href="/jogos-de-amanha"
              className="text-sm font-semibold text-pitch hover:underline"
            >
              Ver programação de amanhã
            </Link>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            {highlights.map((match) => {
              const primary = getPrimaryBroadcast(match.broadcasts);
              const channelText =
                primary?.status === "confirmed"
                  ? primary.channelName ||
                    (primary.platform
                      ? getPlatformDisplay(primary.platform).name
                      : "Transmissão confirmada")
                  : "Transmissão não confirmada";

              return (
                <article
                  key={match.id}
                  className="flex flex-col justify-between gap-2 rounded-lg border border-hairline bg-surface p-4"
                >
                  <div className="space-y-1">
                    <div className="flex items-center justify-between gap-2 text-xs text-muted">
                      <Link
                        href={`/competicoes/${match.competition.slug}`}
                        className="font-medium hover:text-pitch hover:underline"
                      >
                        {match.competition.name}
                      </Link>
                      <span className="font-semibold text-pitch tabular-nums">
                        {formatBrasiliaTime(match.effectiveKickoffAt)} BRT
                      </span>
                    </div>
                    <h3 className="font-display text-xl font-bold text-ink">
                      <Link
                        href={`/jogos/${match.slug}`}
                        className="hover:text-pitch hover:underline"
                      >
                        {match.homeTeam.name} x {match.awayTeam.name}
                      </Link>
                    </h3>
                  </div>
                  <p className="text-xs text-muted">
                    Onde assistir:{" "}
                    <span className="font-medium text-ink">{channelText}</span>
                  </p>
                </article>
              );
            })}
          </div>
        </div>
      )}

      {/* Jogos gratuitos (apenas quando houver transmissões gratuitas confirmadas) */}
      {freeMatches.length > 0 && (
        <div className="space-y-3 rounded-lg border border-hairline bg-subtle p-5">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="font-display text-2xl font-extrabold tracking-tight text-ink">
              Jogos gratuitos confirmados hoje
            </h2>
            <Link
              href="/jogos-no-youtube"
              className="text-sm font-semibold text-pitch hover:underline"
            >
              Ver agenda no YouTube
            </Link>
          </div>
          <p className="text-sm text-muted">
            {freeMatches.length}{" "}
            {freeMatches.length === 1
              ? "partida possui transmissão gratuita confirmada"
              : "partidas possuem transmissão gratuita confirmada"}{" "}
            em TV aberta ou YouTube oficial para o Brasil:
          </p>
          <ul className="grid gap-2.5 sm:grid-cols-2">
            {freeMatches.slice(0, 6).map((match) => {
              const freeBroadcast = match.broadcasts.find(
                (b) =>
                  b.status === "confirmed" &&
                  (b.platform === "youtube" || b.platform === "tv_aberta")
              );
              const label =
                freeBroadcast?.channelName ||
                (freeBroadcast?.platform
                  ? getPlatformDisplay(freeBroadcast.platform).name
                  : "Gratuito");

              return (
                <li
                  key={match.id}
                  className="flex items-center justify-between gap-3 rounded-md border border-hairline bg-surface px-3.5 py-2.5 text-sm"
                >
                  <div className="min-w-0">
                    <Link
                      href={`/jogos/${match.slug}`}
                      className="block truncate font-semibold text-ink hover:text-pitch hover:underline"
                    >
                      {match.homeTeam.name} x {match.awayTeam.name}
                    </Link>
                    <p className="truncate text-xs text-muted">
                      {match.competition.shortName} · {label}
                    </p>
                  </div>
                  <span className="shrink-0 font-display text-base font-bold text-pitch tabular-nums">
                    {formatBrasiliaTime(match.effectiveKickoffAt)}
                  </span>
                </li>
              );
            })}
          </ul>
        </div>
      )}

      {/* Onde assistir + Competições em destaque */}
      <div className="grid gap-6 md:grid-cols-2">
        <div className="space-y-3 rounded-lg border border-hairline bg-surface p-5">
          <h2 className="font-display text-2xl font-extrabold tracking-tight text-ink">
            Onde assistir hoje
          </h2>
          {activeChannels.length > 0 ? (
            <>
              <p className="text-sm text-muted">
                Canais e plataformas com transmissões confirmadas na programação
                de hoje:
              </p>
              <ul className="flex flex-wrap gap-2">
                {activeChannels.map(({ channel, count }) => (
                  <li key={channel.id}>
                    <Link
                      href={channel.path}
                      className="inline-flex items-center gap-1.5 rounded-md border border-hairline bg-subtle px-3 py-1.5 text-sm font-medium text-ink transition-colors hover:border-pitch hover:text-pitch"
                    >
                      <span>{channel.name}</span>
                      <span className="text-xs text-muted tabular-nums">
                        ({count})
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            </>
          ) : (
            <p className="text-sm text-muted">
              Consulte as páginas por canal para acompanhar a grade dos próximos
              dias em{" "}
              <Link
                href="/jogos-na-cazetv"
                className="font-medium text-pitch hover:underline"
              >
                CazéTV
              </Link>
              ,{" "}
              <Link
                href="/jogos-na-globo"
                className="font-medium text-pitch hover:underline"
              >
                Globo
              </Link>
              ,{" "}
              <Link
                href="/jogos-no-sportv"
                className="font-medium text-pitch hover:underline"
              >
                SporTV
              </Link>{" "}
              e{" "}
              <Link
                href="/jogos-na-disney-plus"
                className="font-medium text-pitch hover:underline"
              >
                Disney+
              </Link>
              .
            </p>
          )}
          {platformCounts.size > 0 && (
            <p className="text-xs text-muted">
              Categorias ativas:{" "}
              {Array.from(platformCounts.entries())
                .map(
                  ([plat, count]) =>
                    `${getPlatformDisplay(plat).name} (${count})`
                )
                .join(" · ")}
              .
            </p>
          )}
        </div>

        <div className="space-y-3 rounded-lg border border-hairline bg-surface p-5">
          <h2 className="font-display text-2xl font-extrabold tracking-tight text-ink">
            Competições em destaque
          </h2>
          {competitionsToday.length > 0 ? (
            <>
              <p className="text-sm text-muted">
                Torneios com partidas listadas na agenda de hoje:
              </p>
              <ul className="flex flex-wrap gap-2">
                {competitionsToday.map((comp) => (
                  <li key={comp.slug}>
                    <Link
                      href={`/competicoes/${comp.slug}`}
                      className="inline-flex items-center gap-1.5 rounded-md border border-hairline bg-subtle px-3 py-1.5 text-sm font-medium text-ink transition-colors hover:border-pitch hover:text-pitch"
                    >
                      <span>{comp.name}</span>
                      <span className="text-xs text-muted tabular-nums">
                        ({comp.count})
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            </>
          ) : (
            <p className="text-sm text-muted">
              Não há competições com partidas programadas para hoje. Confira os{" "}
              <Link
                href="/jogos-do-fim-de-semana"
                className="font-medium text-pitch hover:underline"
              >
                jogos do fim de semana
              </Link>
              .
            </p>
          )}
        </div>
      </div>
    </section>
  );
}
