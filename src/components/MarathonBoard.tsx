"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import {
  buildMarathonSequence,
  filterMarathonByMode,
  formatDurationMinutes,
  type MarathonMode,
} from "@/lib/domain/marathon";
import {
  formatBrasiliaShortDate,
  formatBrasiliaTime,
  getPrimaryBroadcast,
} from "@/lib/domain/schedule";
import type { Partida } from "@/lib/domain/types";
import { BroadcastBadge } from "./BroadcastBadge";
import { MarkMatchButton } from "./MarkMatchButton";

interface MarathonBoardProps {
  upcomingMatches: Partida[];
  generatedAtIso: string;
}

export function MarathonBoard({
  upcomingMatches,
  generatedAtIso,
}: MarathonBoardProps) {
  const [markedIds, setMarkedIds] = useState<string[]>([]);
  const [pendingIds, setPendingIds] = useState<Record<string, boolean>>({});
  const [mode, setMode] = useState<MarathonMode>("all");
  const [isLoaded, setIsLoaded] = useState(false);

  useEffect(() => {
    let cancelled = false;
    fetch("/api/markings", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { markedFixtureIds?: string[] } | null) => {
        if (!cancelled && data?.markedFixtureIds) {
          setMarkedIds(data.markedFixtureIds);
        }
      })
      .finally(() => {
        if (!cancelled) setIsLoaded(true);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const markedSet = useMemo(() => new Set(markedIds), [markedIds]);

  const markedMatches = useMemo(() => {
    const selected = upcomingMatches.filter((m) => markedSet.has(m.id));
    return filterMarathonByMode(selected, mode, new Date(generatedAtIso));
  }, [upcomingMatches, markedSet, mode, generatedAtIso]);

  const candidateMatches = useMemo(() => {
    return filterMarathonByMode(
      upcomingMatches,
      mode,
      new Date(generatedAtIso)
    );
  }, [upcomingMatches, mode, generatedAtIso]);

  const sequence = useMemo(
    () => buildMarathonSequence(markedMatches, candidateMatches),
    [markedMatches, candidateMatches]
  );

  async function setMarking(fixtureId: string, marked: boolean) {
    setMarkedIds((prev) =>
      marked
        ? Array.from(new Set([...prev, fixtureId]))
        : prev.filter((id) => id !== fixtureId)
    );
    setPendingIds((prev) => ({ ...prev, [fixtureId]: true }));

    try {
      const res = await fetch("/api/markings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ fixtureId, marked }),
      });
      if (res.ok) {
        const data = (await res.json()) as { markedFixtureIds: string[] };
        setMarkedIds(data.markedFixtureIds);
      }
    } finally {
      setPendingIds((prev) => {
        const next = { ...prev };
        delete next[fixtureId];
        return next;
      });
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2">
          {(
            [
              { id: "all", label: "Todos os dias" },
              { id: "saturday", label: "Meu sábado" },
              { id: "sunday", label: "Meu domingo" },
            ] as const
          ).map((tab) => {
            const active = mode === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setMode(tab.id)}
                aria-pressed={active}
                className={`cursor-pointer rounded-full px-4 py-1.5 text-xs font-semibold transition ${
                  active
                    ? "bg-emerald-500 text-zinc-950"
                    : "border border-zinc-800 bg-zinc-900 text-zinc-300 hover:border-zinc-700 hover:text-white"
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        <p className="text-xs text-zinc-400">
          {sequence.length}{" "}
          {sequence.length === 1
            ? "partida na sequência"
            : "partidas na sequência"}
        </p>
      </div>

      {!isLoaded ? (
        <div className="rounded-2xl border border-zinc-800 bg-zinc-900/50 p-8 text-center text-sm text-zinc-400">
          Carregando sua maratona...
        </div>
      ) : sequence.length === 0 ? (
        <div className="rounded-2xl border border-zinc-800 bg-zinc-900/50 p-8 text-center space-y-3">
          <p className="text-sm font-medium text-zinc-300">
            Nenhuma partida marcada{" "}
            {mode === "saturday"
              ? "para o sábado"
              : mode === "sunday"
                ? "para o domingo"
                : "ainda"}
            .
          </p>
          <Link
            href="/"
            className="inline-flex items-center rounded-xl bg-emerald-500 px-4 py-2 text-xs font-bold text-zinc-950 hover:bg-emerald-400"
          >
            Explorar agenda e marcar partidas
          </Link>
        </div>
      ) : (
        <ol className="space-y-4">
          {sequence.map(({ match, transitionFromPrevious }) => {
            const primaryBroadcast = getPrimaryBroadcast(match.broadcasts);
            return (
              <li key={match.id} className="space-y-3">
                {transitionFromPrevious && (
                  <div className="ml-4 border-l-2 border-zinc-800 pl-4 py-1 space-y-2">
                    {transitionFromPrevious.type === "overlap" ? (
                      <div className="inline-flex items-center gap-2 rounded-lg border border-amber-500/40 bg-amber-500/10 px-3 py-1.5 text-xs font-semibold text-amber-200">
                        <span>
                          ⚠ Sobreposição estimada de{" "}
                          {formatDurationMinutes(transitionFromPrevious.minutes)}
                        </span>
                      </div>
                    ) : (
                      <div className="space-y-2">
                        <div className="inline-flex items-center gap-2 rounded-lg border border-zinc-800 bg-zinc-900/80 px-3 py-1.5 text-xs text-zinc-300">
                          <span>
                            ⏱ Janela livre de{" "}
                            <strong className="text-emerald-400">
                              {formatDurationMinutes(
                                transitionFromPrevious.minutes
                              )}
                            </strong>
                          </span>
                        </div>

                        {transitionFromPrevious.suggestions.length > 0 && (
                          <div className="rounded-xl border border-zinc-800/80 bg-zinc-900/40 p-3 space-y-2">
                            <p className="text-xs font-semibold text-zinc-400">
                              Encaixar nesta janela livre:
                            </p>
                            <div className="grid gap-2 sm:grid-cols-2">
                              {transitionFromPrevious.suggestions.map(
                                (suggestion) => (
                                  <div
                                    key={suggestion.id}
                                    className="flex items-center justify-between gap-2 rounded-lg border border-zinc-800 bg-zinc-950/70 px-3 py-2"
                                  >
                                    <div className="min-w-0">
                                      <p className="truncate text-xs font-semibold text-white">
                                        {suggestion.homeTeam.shortName} x{" "}
                                        {suggestion.awayTeam.shortName}
                                      </p>
                                      <p className="text-[11px] text-zinc-400">
                                        {formatBrasiliaTime(
                                          suggestion.effectiveKickoffAt
                                        )}{" "}
                                        · {suggestion.competition.shortName}
                                      </p>
                                    </div>
                                    <button
                                      type="button"
                                      onClick={() =>
                                        setMarking(suggestion.id, true)
                                      }
                                      disabled={Boolean(
                                        pendingIds[suggestion.id]
                                      )}
                                      className="shrink-0 cursor-pointer rounded-lg bg-emerald-500/20 px-2.5 py-1 text-[11px] font-bold text-emerald-300 hover:bg-emerald-500/30"
                                    >
                                      + Encaixar
                                    </button>
                                  </div>
                                )
                              )}
                            </div>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                )}

                <article className="flex flex-col justify-between gap-4 rounded-2xl border border-emerald-500/40 bg-emerald-950/20 p-5 sm:flex-row sm:items-center">
                  <div className="space-y-2">
                    <div className="flex flex-wrap items-center gap-2 text-xs text-zinc-400">
                      <span className="rounded-md bg-zinc-800 px-2 py-0.5 font-mono font-bold text-emerald-400">
                        {formatBrasiliaShortDate(match.effectiveKickoffAt)} ·{" "}
                        {formatBrasiliaTime(match.effectiveKickoffAt)}
                      </span>
                      <Link
                        href={`/competicoes/${match.competition.slug}`}
                        className="font-semibold text-zinc-300 hover:text-emerald-300"
                      >
                        {match.competition.name}
                      </Link>
                    </div>

                    <h2 className="text-xl font-bold text-white">
                      <Link
                        href={`/jogos/${match.slug}`}
                        className="hover:text-emerald-300 transition"
                      >
                        {match.homeTeam.name}{" "}
                        <span className="font-normal text-zinc-500">x</span>{" "}
                        {match.awayTeam.name}
                      </Link>
                    </h2>

                    <BroadcastBadge
                      broadcast={primaryBroadcast}
                    />
                  </div>

                  <div className="flex items-center gap-3">
                    <MarkMatchButton
                      isMarked={true}
                      isSaving={Boolean(pendingIds[match.id])}
                      onClick={() => setMarking(match.id, false)}
                      markedLabel="Desmarcar"
                    />
                  </div>
                </article>
              </li>
            );
          })}
        </ol>
      )}
    </div>
  );
}
