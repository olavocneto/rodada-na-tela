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

      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E4E7EC] pb-4">
        <div className="inline-flex rounded-md border border-[#D0D5DD] bg-[#F2F4F7] p-0.5">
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
                className={`cursor-pointer rounded px-3.5 py-1.5 text-xs font-semibold transition ${
                  active
                    ? "bg-[#0F3D2E] text-white"
                    : "text-[#4B5563] hover:text-[#111827]"
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <p className="text-xs font-medium text-[#4B5563] tabular-nums">
            {sequence.length}{" "}
            {sequence.length === 1
              ? "partida na sequência"
              : "partidas na sequência"}
          </p>

          {isLoaded && sequence.length > 0 && (
            <button
              type="button"
              onClick={() => setIsStoryModalOpen(true)}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-md bg-[#0F3D2E] px-3.5 py-1.5 text-xs font-semibold text-white transition hover:bg-[#14533E]"
            >
              <svg
                aria-hidden="true"
                viewBox="0 0 16 16"
                className="h-3.5 w-3.5 fill-none stroke-current"
                strokeWidth="1.6"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M11 5.5a2 2 0 1 0 0-4 2 2 0 0 0 0 4Zm-6 4a2 2 0 1 0 0-4 2 2 0 0 0 0 4Zm6 5a2 2 0 1 0 0-4 2 2 0 0 0 0 4ZM6.7 8.5l2.6 1.5m0-4-2.6 1.5"
                />
              </svg>
              Compartilhar
            </button>
          )}
        </div>
      </div>

      {!isLoaded ? (
        <div className="rounded-lg border border-[#E4E7EC] bg-[#F9FAFB] p-8 text-sm text-[#4B5563]">
          Carregando sua maratona...
        </div>
      ) : sequence.length === 0 ? (
        <div className="space-y-3 rounded-lg border border-[#E4E7EC] bg-[#F9FAFB] p-8">
          <p className="text-sm font-medium text-[#111827]">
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
            className="inline-flex items-center rounded-md bg-[#0F3D2E] px-4 py-2 text-xs font-semibold text-white hover:bg-[#14533E]"
          >
            Explorar agenda e marcar partidas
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
                  <div className="ml-4 space-y-2 border-l-2 border-dashed border-[#D0D5DD] py-1 pl-4">
                    {transitionFromPrevious.type === "overlap" ? (
                      <div className="inline-flex items-center rounded border border-[#F59E0B] bg-[#FEF3C7] px-3 py-1 text-xs font-semibold text-[#92400E]">
                        Sobreposição estimada de{" "}
                        {formatDurationMinutes(transitionFromPrevious.minutes)}
                      </div>
                    ) : (
                      <div className="space-y-2">
                        <div className="inline-flex items-center rounded border border-[#E4E7EC] bg-[#F2F4F7] px-3 py-1 text-xs text-[#374151]">
                          Janela livre de{" "}
                          <strong className="ml-1 text-[#0F3D2E]">
                            {formatDurationMinutes(
                              transitionFromPrevious.minutes
                            )}
                          </strong>
                        </div>

                        {transitionFromPrevious.suggestions.length > 0 && (
                          <div className="space-y-2 rounded-md border border-[#E4E7EC] bg-[#F9FAFB] p-3">
                            <p className="text-xs font-semibold text-[#374151]">
                              Encaixar nesta janela livre
                            </p>
                            <div className="grid gap-2 sm:grid-cols-2">
                              {transitionFromPrevious.suggestions.map(
                                (suggestion) => (
                                  <div
                                    key={suggestion.id}
                                    className="flex items-center justify-between gap-2 rounded border border-[#E4E7EC] bg-white px-3 py-2"
                                  >
                                    <div className="min-w-0">
                                      <p className="truncate text-xs font-semibold text-[#111827]">
                                        {suggestion.homeTeam.shortName} x{" "}
                                        {suggestion.awayTeam.shortName}
                                      </p>
                                      <p className="text-[11px] text-[#4B5563] tabular-nums">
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
                                      className="shrink-0 cursor-pointer rounded bg-[#0F3D2E] px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-[#14533E]"
                                    >
                                      Encaixar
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

                <article
                  className={`grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-2.5 rounded-lg border border-[#E4E7EC] border-l-4 p-4 sm:gap-x-5 sm:p-5 ${
                    finished
                      ? "border-l-[#9CA3AF] bg-[#F9FAFB] opacity-80"
                      : "border-l-[#D97706] bg-white"
                  }`}
                >
                  <div className="col-span-2 min-w-0 space-y-1.5 sm:col-span-1">
                    <div className="flex flex-wrap items-center gap-2 text-xs text-[#4B5563]">
                      <span
                        className={`font-display text-base font-bold tabular-nums ${
                          finished ? "text-[#4B5563]" : "text-[#0F3D2E]"
                        }`}
                      >
                        <LocalShortDate isoDate={match.effectiveKickoffAt} />{" "}
                        <LocalTime isoDate={match.effectiveKickoffAt} />
                      </span>
                      <span className="text-[#9CA3AF]">/</span>
                      <Link
                        href={`/competicoes/${match.competition.slug}`}
                        className="font-medium hover:text-[#0F3D2E] hover:underline"
                      >
                        {match.competition.name}
                      </Link>
                      {finished && (
                        <>
                          <span className="text-[#9CA3AF]">/</span>
                          <span className="font-medium text-[#6B7280]">
                            {getMatchStatusLabel("finished")}
                          </span>
                        </>
                      )}
                    </div>

                    <h2 className="font-display text-[22px] font-extrabold leading-[1.15] tracking-tight text-[#0B1320] sm:text-2xl">
                      <Link
                        href={`/jogos/${match.slug}`}
                        className="hover:text-[#0F3D2E] hover:underline"
                      >
                        <span>{match.homeTeam.name}</span>
                        <span className="mx-1.5 font-sans text-sm font-medium text-[#9CA3AF]">
                          x
                        </span>
                        <span>{match.awayTeam.name}</span>
                      </Link>
                    </h2>
                  </div>

                  <div className="col-start-1 flex min-w-0 flex-wrap items-center gap-1.5">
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
