"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import {
  buildTimelineSlots,
  filterMatches,
  formatBrasiliaDateLabel,
  formatBrasiliaTime,
  formatGapLabel,
  getBrasiliaDateKey,
  getMatchStatusLabel,
  getPrimaryBroadcast,
  pickNextHighlightMatch,
} from "@/lib/domain/schedule";
import type { Partida, Plataforma } from "@/lib/domain/types";
import { BroadcastBadge } from "./BroadcastBadge";
import { MarkMatchButton } from "./MarkMatchButton";

interface TodayScheduleBoardProps {
  matches: Partida[];
  dateLabelPtBr: string;
  generatedAtIso: string;
  showHero?: boolean;
  hidePlatformFilter?: boolean;
  hideCompetitionFilter?: boolean;
}

function formatCountdown(targetIso: string, nowMs: number): string {
  const diffSec = Math.floor((new Date(targetIso).getTime() - nowMs) / 1000);
  if (diffSec <= 0) return "Começando agora";
  const hours = Math.floor(diffSec / 3600);
  const minutes = Math.floor((diffSec % 3600) / 60);
  const seconds = diffSec % 60;
  if (hours > 0) {
    return `${hours}h ${String(minutes).padStart(2, "0")}m ${String(seconds).padStart(2, "0")}s`;
  }
  return `${minutes}m ${String(seconds).padStart(2, "0")}s`;
}

function updateMarkedIdsList(
  prev: string[],
  fixtureId: string,
  marked: boolean
): string[] {
  return marked
    ? Array.from(new Set([...prev, fixtureId]))
    : prev.filter((id) => id !== fixtureId);
}

export function TodayScheduleBoard({
  matches,
  dateLabelPtBr,
  generatedAtIso,
  showHero = true,
  hidePlatformFilter = false,
  hideCompetitionFilter = false,
}: TodayScheduleBoardProps) {
  const [markedIds, setMarkedIds] = useState<string[]>([]);
  const [pendingIds, setPendingIds] = useState<Record<string, boolean>>({});
  const [selectedDateKey, setSelectedDateKey] = useState<string>("");
  const [selectedCompetition, setSelectedCompetition] = useState<string>("");
  const [teamQuery, setTeamQuery] = useState<string>("");
  const [selectedPlatform, setSelectedPlatform] = useState<Plataforma | "">("");
  const [onlyAvailableNow, setOnlyAvailableNow] = useState<boolean>(false);
  const [onlyWeekend, setOnlyWeekend] = useState<boolean>(false);
  const [onlyMarathon, setOnlyMarathon] = useState<boolean>(false);
  const [nowMs, setNowMs] = useState<number>(() =>
    new Date(generatedAtIso).getTime()
  );
  const [feedbackError, setFeedbackError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    fetch("/api/markings", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { markedFixtureIds?: string[] } | null) => {
        if (!cancelled && data?.markedFixtureIds) {
          setMarkedIds(data.markedFixtureIds);
        }
      })
      .catch(() => {
        // Keep initial empty state silently if offline
      });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    const interval = setInterval(() => {
      setNowMs(Date.now());
    }, 1000);
    return () => clearInterval(interval);
  }, []);

  const markedSet = useMemo(() => new Set(markedIds), [markedIds]);

  const availableDates = useMemo(() => {
    const keys = new Set<string>();
    for (const m of matches) {
      keys.add(getBrasiliaDateKey(new Date(m.effectiveKickoffAt)));
    }
    return Array.from(keys).sort();
  }, [matches]);

  const availableCompetitions = useMemo(() => {
    const map = new Map<string, string>();
    for (const m of matches) {
      map.set(m.competition.slug, m.competition.name);
    }
    return Array.from(map.entries())
      .map(([slug, name]) => ({ slug, name }))
      .sort((a, b) => a.name.localeCompare(b.name, "pt-BR"));
  }, [matches]);

  const highlightMatch = useMemo(
    () => (showHero ? pickNextHighlightMatch(matches, new Date(nowMs)) : null),
    [matches, nowMs, showHero]
  );

  const filteredMatches = useMemo(() => {
    const base = filterMatches(
      matches,
      {
        dateKey: selectedDateKey || undefined,
        competitionSlug: selectedCompetition || undefined,
        teamQuery: teamQuery || undefined,
        platform: selectedPlatform || undefined,
        availableNow: onlyAvailableNow,
        weekendOnly: onlyWeekend,
      },
      new Date(nowMs)
    );
    return onlyMarathon ? base.filter((m) => markedSet.has(m.id)) : base;
  }, [
    matches,
    selectedDateKey,
    selectedCompetition,
    teamQuery,
    selectedPlatform,
    onlyAvailableNow,
    onlyWeekend,
    onlyMarathon,
    markedSet,
    nowMs,
  ]);

  const timelineSlots = useMemo(
    () => buildTimelineSlots(filteredMatches),
    [filteredMatches]
  );

  const hasActiveFilters = Boolean(
    selectedDateKey ||
      selectedCompetition ||
      teamQuery.trim() ||
      selectedPlatform ||
      onlyAvailableNow ||
      onlyWeekend ||
      onlyMarathon
  );

  function resetFilters() {
    setSelectedDateKey("");
    setSelectedCompetition("");
    setTeamQuery("");
    setSelectedPlatform("");
    setOnlyAvailableNow(false);
    setOnlyWeekend(false);
    setOnlyMarathon(false);
  }

  async function toggleMark(fixtureId: string) {
    const currentlyMarked = markedSet.has(fixtureId);
    const nextMarked = !currentlyMarked;
    setFeedbackError(null);

    setMarkedIds((prev) => updateMarkedIdsList(prev, fixtureId, nextMarked));
    setPendingIds((prev) => ({ ...prev, [fixtureId]: true }));

    try {
      const res = await fetch("/api/markings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ fixtureId, marked: nextMarked }),
      });

      if (!res.ok) {
        throw new Error("Falha ao salvar marcação");
      }

      const data = (await res.json()) as { markedFixtureIds: string[] };
      setMarkedIds(data.markedFixtureIds);
    } catch {
      setMarkedIds((prev) =>
        updateMarkedIdsList(prev, fixtureId, currentlyMarked)
      );
      setFeedbackError("Não foi possível salvar sua marcação. Tente novamente.");
    } finally {
      setPendingIds((prev) => {
        const next = { ...prev };
        delete next[fixtureId];
        return next;
      });
    }
  }

  const highlightBroadcast = highlightMatch
    ? getPrimaryBroadcast(highlightMatch.broadcasts)
    : null;
  const highlightMarked = highlightMatch
    ? markedSet.has(highlightMatch.id)
    : false;

  return (
    <div className="space-y-8">
      {highlightMatch && (
        <section
          aria-labelledby="proximo-jogo-heading"
          className="relative overflow-hidden rounded-2xl border border-emerald-500/30 bg-gradient-to-br from-emerald-950/70 via-zinc-900 to-zinc-950 p-6 shadow-xl"
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/20 px-3 py-1 text-xs font-bold uppercase tracking-wider text-emerald-300">
                <span className="h-2 w-2 animate-pulse rounded-full bg-emerald-400" />
                Próxima partida da maratona
              </span>
              <Link
                href={`/competicoes/${highlightMatch.competition.slug}`}
                className="text-xs font-medium text-zinc-400 hover:text-emerald-300"
              >
                {highlightMatch.competition.name}
                {highlightMatch.roundName ? ` · ${highlightMatch.roundName}` : ""}
              </Link>
            </div>
            <div className="font-mono text-sm font-semibold text-emerald-300">
              {formatBrasiliaTime(highlightMatch.effectiveKickoffAt)} (BRT) ·{" "}
              <span suppressHydrationWarning>
                {formatCountdown(highlightMatch.effectiveKickoffAt, nowMs)}
              </span>
            </div>
          </div>

          <div className="mt-5 flex flex-col justify-between gap-5 md:flex-row md:items-center">
            <div>
              <h2
                id="proximo-jogo-heading"
                className="text-2xl font-extrabold tracking-tight text-white sm:text-3xl"
              >
                <Link
                  href={`/jogos/${highlightMatch.slug}`}
                  className="hover:text-emerald-300 transition"
                >
                  {highlightMatch.homeTeam.name}{" "}
                  <span className="text-emerald-400">x</span>{" "}
                  {highlightMatch.awayTeam.name}
                </Link>
              </h2>
              <div className="mt-3 flex flex-wrap items-center gap-2">
                <BroadcastBadge broadcast={highlightBroadcast} />
                {highlightMatch.venueName && (
                  <span className="text-xs text-zinc-400">
                    {highlightMatch.venueName}
                  </span>
                )}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <MarkMatchButton
                isMarked={highlightMarked}
                isSaving={Boolean(pendingIds[highlightMatch.id])}
                onClick={() => toggleMark(highlightMatch.id)}
                markedLabel="✓ Partida marcada"
                unmarkedLabel="+ Marcar partida"
                size="md"
              />
              {highlightBroadcast?.status === "confirmed" &&
                highlightBroadcast.officialUrl && (
                  <a
                    href={highlightBroadcast.officialUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center justify-center rounded-xl border border-zinc-700 bg-zinc-900 px-4 py-3 text-sm font-semibold text-zinc-100 transition hover:border-zinc-500 hover:bg-zinc-800"
                  >
                    Onde assistir ↗
                  </a>
                )}
            </div>
          </div>
        </section>
      )}

      {/* Barra de filtros da agenda */}
      <section aria-label="Filtros da agenda" className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-bold text-white">
              Timeline —{" "}
              <span className="capitalize text-zinc-300">{dateLabelPtBr}</span>
            </h2>
            <p className="text-xs text-zinc-400">
              Horário de Brasília (BRT) · Transmissões oficiais no Brasil
              (YouTube aberto e Disney+)
            </p>
          </div>
          <div className="rounded-xl border border-zinc-800 bg-zinc-900/80 px-3.5 py-2 text-xs text-zinc-300">
            Sua Maratona:{" "}
            <strong className="text-emerald-400">
              {markedIds.length}{" "}
              {markedIds.length === 1 ? "partida marcada" : "partidas marcadas"}
            </strong>
          </div>
        </div>

        <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
          <input
            type="search"
            value={teamQuery}
            onChange={(e) => setTeamQuery(e.target.value)}
            placeholder="Buscar clube (ex.: Flamengo)..."
            aria-label="Filtrar por clube"
            className="rounded-xl border border-zinc-800 bg-zinc-900 px-3.5 py-2 text-xs text-zinc-100 placeholder:text-zinc-500 focus:border-emerald-500 focus:outline-none"
          />

          {!hideCompetitionFilter && (
            <select
              value={selectedCompetition}
              onChange={(e) => setSelectedCompetition(e.target.value)}
              aria-label="Filtrar por competição"
              className="rounded-xl border border-zinc-800 bg-zinc-900 px-3.5 py-2 text-xs text-zinc-100 focus:border-emerald-500 focus:outline-none"
            >
              <option value="">Todas as competições</option>
              {availableCompetitions.map((comp) => (
                <option key={comp.slug} value={comp.slug}>
                  {comp.name}
                </option>
              ))}
            </select>
          )}

          {availableDates.length > 1 && (
            <select
              value={selectedDateKey}
              onChange={(e) => setSelectedDateKey(e.target.value)}
              aria-label="Filtrar por data"
              className="rounded-xl border border-zinc-800 bg-zinc-900 px-3.5 py-2 text-xs text-zinc-100 focus:border-emerald-500 focus:outline-none"
            >
              <option value="">Todas as datas</option>
              {availableDates.map((dk) => (
                <option key={dk} value={dk}>
                  {formatBrasiliaDateLabel(new Date(`${dk}T12:00:00-03:00`))}
                </option>
              ))}
            </select>
          )}
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setOnlyAvailableNow((v) => !v)}
            aria-pressed={onlyAvailableNow}
            className={`cursor-pointer rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
              onlyAvailableNow
                ? "bg-emerald-500 text-zinc-950"
                : "border border-zinc-800 bg-zinc-900 text-zinc-300 hover:border-zinc-700 hover:text-white"
            }`}
          >
            Disponível agora
          </button>

          <button
            type="button"
            onClick={() => setOnlyMarathon((v) => !v)}
            aria-pressed={onlyMarathon}
            className={`cursor-pointer rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
              onlyMarathon
                ? "bg-emerald-500 text-zinc-950"
                : "border border-zinc-800 bg-zinc-900 text-zinc-300 hover:border-zinc-700 hover:text-white"
            }`}
          >
            Minha Maratona ({markedIds.length})
          </button>

          {availableDates.length > 1 && (
            <button
              type="button"
              onClick={() => setOnlyWeekend((v) => !v)}
              aria-pressed={onlyWeekend}
              className={`cursor-pointer rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
                onlyWeekend
                  ? "bg-emerald-500 text-zinc-950"
                  : "border border-zinc-800 bg-zinc-900 text-zinc-300 hover:border-zinc-700 hover:text-white"
              }`}
            >
              Fim de semana
            </button>
          )}

          {!hidePlatformFilter && (
            <>
              <button
                type="button"
                onClick={() =>
                  setSelectedPlatform((p) => (p === "youtube" ? "" : "youtube"))
                }
                aria-pressed={selectedPlatform === "youtube"}
                className={`cursor-pointer rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
                  selectedPlatform === "youtube"
                    ? "bg-emerald-500 text-zinc-950"
                    : "border border-zinc-800 bg-zinc-900 text-zinc-300 hover:border-zinc-700 hover:text-white"
                }`}
              >
                YouTube — gratuito
              </button>

              <button
                type="button"
                onClick={() =>
                  setSelectedPlatform((p) =>
                    p === "disney_plus" ? "" : "disney_plus"
                  )
                }
                aria-pressed={selectedPlatform === "disney_plus"}
                className={`cursor-pointer rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
                  selectedPlatform === "disney_plus"
                    ? "bg-emerald-500 text-zinc-950"
                    : "border border-zinc-800 bg-zinc-900 text-zinc-300 hover:border-zinc-700 hover:text-white"
                }`}
              >
                Disney+ — requer assinatura
              </button>
            </>
          )}

          {hasActiveFilters && (
            <button
              type="button"
              onClick={resetFilters}
              className="cursor-pointer rounded-full border border-zinc-700 px-3.5 py-1.5 text-xs font-semibold text-zinc-300 hover:border-zinc-500 hover:text-white"
            >
              Limpar filtros
            </button>
          )}
        </div>

        {feedbackError && (
          <p
            role="alert"
            className="rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2 text-xs text-red-200"
          >
            {feedbackError}
          </p>
        )}
      </section>

      {/* Timeline visual de partidas */}
      <section aria-label="Lista de partidas">
        {timelineSlots.length === 0 ? (
          <div className="rounded-2xl border border-zinc-800 bg-zinc-900/50 p-8 text-center">
            <p className="text-sm font-medium text-zinc-300">
              {onlyMarathon
                ? "Você ainda não marcou nenhuma partida para sua maratona."
                : "Nenhuma partida encontrada para os filtros selecionados."}
            </p>
            {hasActiveFilters && (
              <button
                type="button"
                onClick={resetFilters}
                className="mt-3 cursor-pointer rounded-lg border border-zinc-700 px-3 py-1.5 text-xs font-semibold text-emerald-300 hover:border-emerald-500/50"
              >
                Limpar filtros
              </button>
            )}
          </div>
        ) : (
          <ol className="space-y-6">
            {timelineSlots.map((slot) => (
              <li key={slot.kickoffAt} className="space-y-3">
                <div className="flex items-center gap-3">
                  <time
                    dateTime={slot.kickoffAt}
                    className="inline-flex items-center rounded-lg bg-zinc-800 px-3 py-1 font-mono text-sm font-bold text-emerald-400"
                  >
                    {availableDates.length > 1
                      ? `${getBrasiliaDateKey(new Date(slot.kickoffAt)).slice(5).split("-").reverse().join("/")} · ${slot.timeLabel}`
                      : slot.timeLabel}
                  </time>
                  <div className="h-px flex-1 bg-zinc-800" />
                  {slot.minutesSincePreviousSlot !== null && (
                    <span className="text-xs font-medium text-zinc-400">
                      {formatGapLabel(slot.minutesSincePreviousSlot)}
                    </span>
                  )}
                </div>

                <div className="grid gap-3 md:grid-cols-2">
                  {slot.matches.map((match) => {
                    const primaryBroadcast = getPrimaryBroadcast(
                      match.broadcasts
                    );
                    const isMarked = markedSet.has(match.id);
                    const isSaving = Boolean(pendingIds[match.id]);

                    return (
                      <article
                        key={match.id}
                        className={`flex flex-col justify-between gap-4 rounded-2xl border p-4 transition ${
                          isMarked
                            ? "border-emerald-500/50 bg-emerald-950/20"
                            : "border-zinc-800/90 bg-zinc-900/70 hover:border-zinc-700"
                        }`}
                      >
                        <div className="space-y-2.5">
                          <div className="flex items-center justify-between gap-2 text-xs text-zinc-400">
                            <Link
                              href={`/competicoes/${match.competition.slug}`}
                              className="font-semibold text-zinc-300 hover:text-emerald-300"
                            >
                              {match.competition.name}
                            </Link>
                            <span>
                              {getMatchStatusLabel(match.effectiveStatus)}
                            </span>
                          </div>

                          <h3 className="text-lg font-bold text-white">
                            <Link
                              href={`/jogos/${match.slug}`}
                              className="hover:text-emerald-300 transition"
                            >
                              {match.homeTeam.name}{" "}
                              <span className="font-normal text-zinc-500">
                                x
                              </span>{" "}
                              {match.awayTeam.name}
                            </Link>
                          </h3>

                          <div className="flex flex-wrap items-center gap-2">
                            <BroadcastBadge broadcast={primaryBroadcast} />
                          </div>
                        </div>

                        <div className="flex items-center justify-between gap-2 border-t border-zinc-800/80 pt-3">
                          <MarkMatchButton
                            isMarked={isMarked}
                            isSaving={isSaving}
                            onClick={() => toggleMark(match.id)}
                          />

                          {primaryBroadcast?.status === "confirmed" &&
                          primaryBroadcast.officialUrl ? (
                            <a
                              href={primaryBroadcast.officialUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="text-xs font-semibold text-zinc-200 underline decoration-zinc-600 underline-offset-4 hover:text-emerald-300"
                            >
                              Assistir oficial ↗
                            </a>
                          ) : (
                            <Link
                              href={`/jogos/${match.slug}`}
                              className="text-xs text-zinc-400 hover:text-emerald-300"
                            >
                              Detalhes →
                            </Link>
                          )}
                        </div>
                      </article>
                    );
                  })}
                </div>
              </li>
            ))}
          </ol>
        )}
      </section>

      <aside
        aria-label="Espaço reservado para publicidade"
        className="rounded-xl border border-dashed border-zinc-800 bg-zinc-900/30 px-4 py-5 text-center text-xs text-zinc-500"
      >
        Espaço reservado para publicidade — ativado somente após validação da
        retenção
      </aside>
    </div>
  );
}
