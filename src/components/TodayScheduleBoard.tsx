"use client";

import { useEffect, useMemo, useState } from "react";
import {
  buildTimelineSlots,
  formatBrasiliaTime,
  formatGapLabel,
  getBroadcastStateLabel,
  getMatchStatusLabel,
  getPlatformDisplay,
  getPrimaryBroadcast,
  pickNextHighlightMatch,
} from "@/lib/domain/schedule";
import type { Partida, Transmissao } from "@/lib/domain/types";

type QuickFilter = "all" | "marathon" | "youtube" | "disney_plus";

interface TodayScheduleBoardProps {
  matches: Partida[];
  dateLabelPtBr: string;
  generatedAtIso: string;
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

function MarkMatchButton({
  isMarked,
  isSaving,
  onClick,
  markedLabel = "✓ Marcado",
  unmarkedLabel = "+ Marcar partida",
  size = "sm",
}: {
  isMarked: boolean;
  isSaving: boolean;
  onClick: () => void;
  markedLabel?: string;
  unmarkedLabel?: string;
  size?: "sm" | "md";
}) {
  const paddingClass = size === "md" ? "px-5 py-3 text-sm" : "px-4 py-2 text-xs";
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={isSaving}
      aria-pressed={isMarked}
      className={`inline-flex cursor-pointer items-center justify-center gap-2 rounded-xl font-bold transition ${paddingClass} ${
        isMarked
          ? "border border-emerald-400/50 bg-emerald-500/20 text-emerald-200 hover:bg-emerald-500/30"
          : "bg-emerald-500 text-zinc-950 hover:bg-emerald-400"
      }`}
    >
      {isMarked ? markedLabel : unmarkedLabel}
    </button>
  );
}

function BroadcastBadge({ broadcast }: { broadcast: Transmissao | null }) {
  if (!broadcast || broadcast.status === "unconfirmed") {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-500/30 bg-amber-500/10 px-2.5 py-1 text-xs font-medium text-amber-200">
        <span className="h-1.5 w-1.5 rounded-full bg-amber-400" />
        {getBroadcastStateLabel("unconfirmed")}
      </span>
    );
  }

  if (broadcast.status === "not_on_supported_platforms") {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full border border-zinc-700 bg-zinc-800/80 px-2.5 py-1 text-xs font-medium text-zinc-300">
        <span className="h-1.5 w-1.5 rounded-full bg-zinc-500" />
        {getBroadcastStateLabel("not_on_supported_platforms")}
      </span>
    );
  }

  const platform = broadcast.platform
    ? getPlatformDisplay(broadcast.platform)
    : null;

  if (platform?.isFree) {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full border border-red-500/40 bg-red-500/15 px-2.5 py-1 text-xs font-semibold text-red-200">
        <span className="h-1.5 w-1.5 rounded-full bg-red-400" />
        {platform.fullLabel}
        {broadcast.channelName ? ` · ${broadcast.channelName}` : ""}
      </span>
    );
  }

  return (
    <span className="inline-flex items-center gap-1.5 rounded-full border border-sky-500/40 bg-sky-500/15 px-2.5 py-1 text-xs font-semibold text-sky-200">
      <span className="h-1.5 w-1.5 rounded-full bg-sky-400" />
      {platform ? platform.fullLabel : getBroadcastStateLabel("confirmed")}
      {broadcast.channelName ? ` · ${broadcast.channelName}` : ""}
    </span>
  );
}

export function TodayScheduleBoard({
  matches,
  dateLabelPtBr,
  generatedAtIso,
}: TodayScheduleBoardProps) {
  const [markedIds, setMarkedIds] = useState<string[]>([]);
  const [pendingIds, setPendingIds] = useState<Record<string, boolean>>({});
  const [activeFilter, setActiveFilter] = useState<QuickFilter>("all");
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

  const highlightMatch = useMemo(
    () => pickNextHighlightMatch(matches, new Date(nowMs)),
    [matches, nowMs]
  );

  const filteredMatches = useMemo(() => {
    return matches.filter((match) => {
      if (activeFilter === "marathon") return markedSet.has(match.id);
      if (activeFilter === "youtube") {
        return match.broadcasts.some(
          (b) => b.status === "confirmed" && b.platform === "youtube"
        );
      }
      if (activeFilter === "disney_plus") {
        return match.broadcasts.some(
          (b) => b.status === "confirmed" && b.platform === "disney_plus"
        );
      }
      return true;
    });
  }, [matches, activeFilter, markedSet]);

  const timelineSlots = useMemo(
    () => buildTimelineSlots(filteredMatches),
    [filteredMatches]
  );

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
      {/* Hero: Próximo jogo em destaque */}
      {highlightMatch && (
        <section
          aria-labelledby="proximo-jogo-heading"
          className="relative overflow-hidden rounded-2xl border border-emerald-500/30 bg-gradient-to-br from-emerald-950/70 via-zinc-900 to-zinc-950 p-6 shadow-xl"
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/20 px-3 py-1 text-xs font-bold uppercase tracking-wider text-emerald-300">
                <span className="h-2 w-2 animate-pulse rounded-full bg-emerald-400" />
                Próximo jogo da maratona
              </span>
              <span className="text-xs font-medium text-zinc-400">
                {highlightMatch.competition.name}
                {highlightMatch.roundName ? ` · ${highlightMatch.roundName}` : ""}
              </span>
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
                {highlightMatch.homeTeam.name}{" "}
                <span className="text-emerald-400">x</span>{" "}
                {highlightMatch.awayTeam.name}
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

      {/* Barra de filtros rápidos e resumo da Maratona */}
      <section aria-label="Filtros da agenda de hoje" className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-bold text-white">
              Timeline de hoje —{" "}
              <span className="capitalize text-zinc-300">{dateLabelPtBr}</span>
            </h2>
            <p className="text-xs text-zinc-400">
              Horário de Brasília (BRT) · Transmissões oficiais no Brasil
              (YouTube aberto e Disney+)
            </p>
          </div>
          <div className="rounded-xl border border-zinc-800 bg-zinc-900/80 px-3.5 py-2 text-xs text-zinc-300">
            Sua Maratona de hoje:{" "}
            <strong className="text-emerald-400">
              {markedIds.length}{" "}
              {markedIds.length === 1 ? "partida marcada" : "partidas marcadas"}
            </strong>
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          {(
            [
              { id: "all", label: `Todos os jogos (${matches.length})` },
              {
                id: "marathon",
                label: `Minha Maratona (${markedIds.length})`,
              },
              { id: "youtube", label: "YouTube — gratuito" },
              { id: "disney_plus", label: "Disney+ — requer assinatura" },
            ] as const
          ).map((pill) => {
            const active = activeFilter === pill.id;
            return (
              <button
                key={pill.id}
                type="button"
                onClick={() => setActiveFilter(pill.id)}
                className={`cursor-pointer rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
                  active
                    ? "bg-emerald-500 text-zinc-950"
                    : "border border-zinc-800 bg-zinc-900 text-zinc-300 hover:border-zinc-700 hover:text-white"
                }`}
              >
                {pill.label}
              </button>
            );
          })}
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
      <section aria-label="Lista de partidas de hoje">
        {timelineSlots.length === 0 ? (
          <div className="rounded-2xl border border-zinc-800 bg-zinc-900/50 p-8 text-center">
            <p className="text-sm font-medium text-zinc-300">
              {activeFilter === "marathon"
                ? "Você ainda não marcou nenhuma partida para sua maratona de hoje."
                : "Nenhuma partida encontrada para este filtro hoje."}
            </p>
            {activeFilter !== "all" && (
              <button
                type="button"
                onClick={() => setActiveFilter("all")}
                className="mt-3 cursor-pointer rounded-lg border border-zinc-700 px-3 py-1.5 text-xs font-semibold text-emerald-300 hover:border-emerald-500/50"
              >
                Ver todos os jogos de hoje
              </button>
            )}
          </div>
        ) : (
          <ol className="space-y-6">
            {timelineSlots.map((slot) => (
              <li key={slot.timeLabel} className="space-y-3">
                <div className="flex items-center gap-3">
                  <time
                    dateTime={slot.kickoffAt}
                    className="inline-flex items-center rounded-lg bg-zinc-800 px-3 py-1 font-mono text-sm font-bold text-emerald-400"
                  >
                    {slot.timeLabel}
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
                            <span className="font-semibold text-zinc-300">
                              {match.competition.name}
                            </span>
                            <span>
                              {getMatchStatusLabel(match.effectiveStatus)}
                            </span>
                          </div>

                          <h3 className="text-lg font-bold text-white">
                            {match.homeTeam.name}{" "}
                            <span className="font-normal text-zinc-500">x</span>{" "}
                            {match.awayTeam.name}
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
                            <span className="text-xs text-zinc-500">
                              {match.venueName ?? "Horário de Brasília"}
                            </span>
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

      {/* Espaço reservado para publicidade futura sem competir com "Marcar jogo" */}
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
