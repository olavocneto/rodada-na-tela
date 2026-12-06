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

        <p className="text-xs font-medium text-[#4B5563] tabular-nums">
          {sequence.length}{" "}
          {sequence.length === 1
            ? "partida na sequência"
            : "partidas na sequência"}
        </p>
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
                  className={`flex flex-col justify-between gap-4 rounded-lg border border-[#E4E7EC] border-l-4 p-4 sm:flex-row sm:items-center sm:p-5 ${
                    finished
                      ? "border-l-[#9CA3AF] bg-[#F9FAFB] opacity-80"
                      : "border-l-[#D97706] bg-white"
                  }`}
                >
                  <div className="space-y-1.5">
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

                    <h2 className="text-lg font-bold text-[#111827] sm:text-xl">
                      <Link
                        href={`/jogos/${match.slug}`}
                        className="hover:text-[#0F3D2E] hover:underline"
                      >
                        {match.homeTeam.name} x {match.awayTeam.name}
                      </Link>
                    </h2>

                    <BroadcastBadge broadcast={primaryBroadcast} />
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
