"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { useMarkings } from "@/hooks/useMarkings";
import {
  buildMarathonSequence,
  filterMarathonByMode,
  formatDurationMinutes,
  type MarathonMode,
} from "@/lib/domain/marathon";
import {
  getMatchStatusLabel,
  getPrimaryBroadcast,
  isMatchFinished,
} from "@/lib/domain/schedule";
import type { Partida } from "@/lib/domain/types";
import { BroadcastBadge } from "./BroadcastBadge";
import { LocalShortDate, LocalTime } from "./LocalDateTime";
import { MarathonStoryModal } from "./MarathonStoryModal";
import { MarkMatchButton } from "./MarkMatchButton";
import { PushConsentBanner } from "./PushConsentBanner";

interface MarathonBoardProps {
  upcomingMatches: Partida[];
  generatedAtIso: string;
}

export function MarathonBoard({
  upcomingMatches,
  generatedAtIso,
}: MarathonBoardProps) {
  const { markedSet, pendingIds, isLoaded, setMarking } = useMarkings();
  const [mode, setMode] = useState<MarathonMode>("all");
  const [isStoryModalOpen, setIsStoryModalOpen] = useState(false);
  const [nowMs, setNowMs] = useState<number>(() =>
    new Date(generatedAtIso).getTime()
  );

  useEffect(() => {
    const immediate = window.setTimeout(() => setNowMs(Date.now()), 0);
    const interval = window.setInterval(() => {
      setNowMs(Date.now());
    }, 60_000);
    return () => {
      window.clearTimeout(immediate);
      window.clearInterval(interval);
    };
  }, []);

  const referenceDate = useMemo(() => new Date(nowMs), [nowMs]);

  const markedMatches = useMemo(() => {
    const selected = upcomingMatches.filter((m) => markedSet.has(m.id));
    return filterMarathonByMode(selected, mode, referenceDate);
  }, [upcomingMatches, markedSet, mode, referenceDate]);

  const candidateMatches = useMemo(() => {
    return filterMarathonByMode(upcomingMatches, mode, referenceDate);
  }, [upcomingMatches, mode, referenceDate]);

  const sequence = useMemo(
    () => buildMarathonSequence(markedMatches, candidateMatches),
    [markedMatches, candidateMatches]
  );

  return (
    <div className="space-y-6">
      <PushConsentBanner markedCount={markedSet.size} />

      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-hairline pb-4">
        <div
          role="tablist"
          aria-label="Período da maratona"
          className="inline-flex max-w-full overflow-x-auto overscroll-x-contain rounded-lg border border-hairline bg-subtle p-1"
        >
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
                role="tab"
                aria-selected={active}
                onClick={() => setMode(tab.id)}
                className={`shrink-0 cursor-pointer rounded-md px-3.5 py-1.5 text-sm font-semibold transition-[color,background-color,transform] duration-100 ease-out active:scale-[0.97] ${
                  active
                    ? "bg-surface text-pitch shadow-xs"
                    : "text-muted hover:text-ink"
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-4">
          <p className="text-sm font-medium text-muted tabular-nums">
            {sequence.length}{" "}
            {sequence.length === 1
              ? "partida na sequência"
              : "partidas na sequência"}
          </p>

          {isLoaded && sequence.length > 0 && (
            <button
              type="button"
              onClick={() => setIsStoryModalOpen(true)}
              className="inline-flex cursor-pointer items-center gap-2 rounded-md bg-pitch px-4 py-2 text-sm font-semibold text-on-pitch transition-[background-color,transform] duration-100 ease-out hover:bg-pitch-hover active:scale-[0.97]"
            >
              <svg
                aria-hidden="true"
                viewBox="0 0 16 16"
                className="h-4 w-4 fill-none stroke-current"
                strokeWidth="1.6"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M11 5.5a2 2 0 1 0 0-4 2 2 0 0 0 0 4Zm-6 4a2 2 0 1 0 0-4 2 2 0 0 0 0 4Zm6 5a2 2 0 1 0 0-4 2 2 0 0 0 0 4ZM6.7 8.5l2.6 1.5m0-4-2.6 1.5"
                />
              </svg>
              <span>Compartilhar Story</span>
            </button>
          )}
        </div>
      </div>

      {!isLoaded ? (
        <div className="rounded-lg border border-hairline bg-surface p-8 text-base text-muted">
          Carregando sua maratona...
        </div>
      ) : sequence.length === 0 ? (
        <div className="space-y-4 rounded-lg border border-hairline bg-surface p-8">
          <p className="text-base font-semibold text-ink">
            Nenhuma partida marcada{" "}
            {mode === "saturday"
              ? "para o sábado"
              : mode === "sunday"
                ? "para o domingo"
                : "ainda"}
            .
          </p>
          <p className="max-w-xl text-sm text-muted">
            Escolha partidas na agenda do dia para montar sua sequência sem
            choques de horário e compartilhar o card nos Stories.
          </p>
          <Link
            href="/"
            className="inline-flex items-center rounded-md bg-pitch px-4 py-2.5 text-sm font-semibold text-on-pitch transition-colors duration-150 hover:bg-pitch-hover"
          >
            Explorar agenda de hoje
          </Link>
        </div>
      ) : (
        <ol className="space-y-4">
          {sequence.map(({ match, transitionFromPrevious }) => {
            const primaryBroadcast = getPrimaryBroadcast(match.broadcasts);
            const finished = isMatchFinished(match, referenceDate);
            return (
              <li key={match.id} className="space-y-3">
                {transitionFromPrevious && (
                  <div className="ml-4 space-y-3 border-l-2 border-dashed border-hairline-strong py-1.5 pl-4">
                    {transitionFromPrevious.type === "overlap" ? (
                      <p className="text-sm font-semibold text-gold-ink">
                        Sobreposição estimada de{" "}
                        {formatDurationMinutes(transitionFromPrevious.minutes)}
                      </p>
                    ) : (
                      <div className="space-y-2.5">
                        <p className="text-sm text-muted">
                          Janela livre de{" "}
                          <strong className="font-semibold text-pitch">
                            {formatDurationMinutes(
                              transitionFromPrevious.minutes
                            )}
                          </strong>
                        </p>

                        {transitionFromPrevious.suggestions.length > 0 && (
                          <div className="space-y-2 pt-1">
                            <p className="text-sm font-semibold text-ink">
                              Encaixar nesta janela livre
                            </p>
                            <ul className="divide-y divide-hairline overflow-hidden rounded-md border border-hairline bg-surface">
                              {transitionFromPrevious.suggestions.map(
                                (suggestion) => (
                                  <li
                                    key={suggestion.id}
                                    className="flex items-center justify-between gap-3 px-3.5 py-2.5"
                                  >
                                    <div className="min-w-0">
                                      <p className="truncate text-sm font-semibold text-ink">
                                        {suggestion.homeTeam.shortName} x{" "}
                                        {suggestion.awayTeam.shortName}
                                      </p>
                                      <p className="text-sm text-muted tabular-nums">
                                        <LocalTime
                                          isoDate={
                                            suggestion.effectiveKickoffAt
                                          }
                                        />{" "}
                                        ({suggestion.competition.shortName})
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
                                      className="shrink-0 cursor-pointer rounded-md bg-pitch px-3 py-1.5 text-sm font-semibold text-on-pitch transition-colors duration-150 hover:bg-pitch-hover disabled:opacity-50"
                                    >
                                      Encaixar
                                    </button>
                                  </li>
                                )
                              )}
                            </ul>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                )}

                <article
                  className={`grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-2.5 rounded-lg border border-hairline border-l-4 p-4 sm:gap-x-5 sm:p-5 ${
                    finished
                      ? "border-l-hairline-strong bg-surface/80 opacity-80"
                      : "border-l-gold-border bg-surface"
                  }`}
                >
                  <div className="col-span-2 min-w-0 space-y-1.5 sm:col-span-1">
                    <div className="flex flex-wrap items-center gap-2 text-sm text-muted">
                      <span
                        className={`font-display text-base font-bold tabular-nums ${
                          finished ? "text-muted" : "text-pitch"
                        }`}
                      >
                        <LocalShortDate isoDate={match.effectiveKickoffAt} />{" "}
                        <LocalTime isoDate={match.effectiveKickoffAt} />
                      </span>
                      <span
                        aria-hidden="true"
                        className="text-hairline-strong"
                      >
                        /
                      </span>
                      <Link
                        href={`/competicoes/${match.competition.slug}`}
                        className="font-medium hover:text-pitch hover:underline"
                      >
                        {match.competition.name}
                      </Link>
                      {finished && (
                        <>
                          <span
                            aria-hidden="true"
                            className="text-hairline-strong"
                          >
                            /
                          </span>
                          <span className="font-medium text-muted">
                            {getMatchStatusLabel("finished")}
                          </span>
                        </>
                      )}
                    </div>

                    <h2 className="font-display text-2xl font-extrabold leading-[1.12] tracking-[-0.015em] text-ink">
                      <Link
                        href={`/jogos/${match.slug}`}
                        className="transition-colors duration-150 hover:text-pitch"
                      >
                        <span>{match.homeTeam.name}</span>
                        <span className="mx-2 font-sans text-sm font-medium text-muted">
                          x
                        </span>
                        <span>{match.awayTeam.name}</span>
                      </Link>
                    </h2>
                  </div>

                  <div className="col-start-1 min-w-0">
                    <BroadcastBadge broadcast={primaryBroadcast} />
                  </div>

                  <div className="col-start-2 row-start-2 flex shrink-0 items-center justify-end sm:row-span-2 sm:row-start-1">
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

      {isStoryModalOpen && (
        <MarathonStoryModal
          onClose={() => setIsStoryModalOpen(false)}
          sequence={sequence}
          mode={mode}
        />
      )}
    </div>
  );
}
