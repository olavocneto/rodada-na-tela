"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { useMarkings } from "@/hooks/useMarkings";
import { trackClientEvent } from "@/lib/analytics/client";
import {
  buildMarathonSequence,
  formatDurationMinutes,
} from "@/lib/domain/marathon";
import {
  buildTimelineSlots,
  filterMatches,
  formatBrasiliaDateLabel,
  formatBrasiliaShortDate,
  formatBrasiliaTime,
  formatGapLabel,
  getBrasiliaDateKey,
  getMatchStatusLabel,
  getPrimaryBroadcast,
} from "@/lib/domain/schedule";
import type { Partida, Plataforma } from "@/lib/domain/types";
import { AdSlotPlaceholder } from "./AdSlotPlaceholder";
import { AnalyticsTracker } from "./AnalyticsTracker";
import { BroadcastBadge } from "./BroadcastBadge";
import { MarkMatchButton } from "./MarkMatchButton";
import { PushConsentBanner } from "./PushConsentBanner";

interface TodayScheduleBoardProps {
  matches: Partida[];
  dateLabelPtBr: string;
  generatedAtIso: string;
  hidePlatformFilter?: boolean;
  hideCompetitionFilter?: boolean;
}

function FilterPill({
  active,
  onClick,
  label,
}: {
  active: boolean;
  onClick: () => void;
  label: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={`cursor-pointer rounded-md px-3 py-1.5 text-xs font-medium transition ${
        active
          ? "bg-[#0F3D2E] text-white"
          : "border border-[#D0D5DD] bg-white text-[#374151] hover:border-[#9CA3AF] hover:text-[#111827]"
      }`}
    >
      {label}
    </button>
  );
}

export function TodayScheduleBoard({
  matches,
  dateLabelPtBr,
  generatedAtIso,
  hidePlatformFilter = false,
  hideCompetitionFilter = false,
}: TodayScheduleBoardProps) {
  const {
    markedIds,
    markedSet,
    pendingIds,
    error: feedbackError,
    toggleMarking,
  } = useMarkings();
  const [selectedDateKey, setSelectedDateKey] = useState<string>("");
  const [selectedCompetition, setSelectedCompetition] = useState<string>("");
  const [teamQuery, setTeamQuery] = useState<string>("");
  const [selectedPlatform, setSelectedPlatform] = useState<Plataforma | "">("");
  const [onlyAvailableNow, setOnlyAvailableNow] = useState<boolean>(false);
  const [onlyWeekend, setOnlyWeekend] = useState<boolean>(false);
  const [onlyMarathon, setOnlyMarathon] = useState<boolean>(false);
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState<boolean>(false);
  const referenceDate = useMemo(
    () => new Date(generatedAtIso),
    [generatedAtIso]
  );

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
      referenceDate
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
    referenceDate,
  ]);

  const timelineSlots = useMemo(
    () => buildTimelineSlots(filteredMatches),
    [filteredMatches]
  );

  const marathonPreview = useMemo(() => {
    const marked = matches.filter((m) => markedSet.has(m.id));
    return buildMarathonSequence(marked, matches);
  }, [matches, markedSet]);

  const activeFilterCount = [
    selectedDateKey,
    selectedCompetition,
    teamQuery.trim(),
    selectedPlatform,
    onlyAvailableNow,
    onlyWeekend,
    onlyMarathon,
  ].filter(Boolean).length;

  const hasActiveFilters = activeFilterCount > 0;

  function resetFilters() {
    setSelectedDateKey("");
    setSelectedCompetition("");
    setTeamQuery("");
    setSelectedPlatform("");
    setOnlyAvailableNow(false);
    setOnlyWeekend(false);
    setOnlyMarathon(false);
  }

  return (
    <div className="space-y-8 pb-16 lg:pb-0">
      <AnalyticsTracker pageType="schedule" />

      {/* Grade principal (68%) + Painel lateral vivo da Maratona (32%) */}
      <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_320px] lg:items-start">
        <div className="space-y-6">
          {/* Barra de filtros */}
          <section aria-label="Filtros da agenda" className="space-y-2.5">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h2 className="font-display text-2xl font-bold tracking-tight text-[#111827]">
                Grade de horários
              </h2>
              <p className="text-xs capitalize text-[#4B5563]">
                {dateLabelPtBr} (horário de Brasília)
              </p>
            </div>

            {/* Linha compacta no mobile: busca + botão Filtros */}
            <div className="flex items-center gap-2 sm:hidden">
              <input
                type="search"
                value={teamQuery}
                onChange={(e) => {
                  const val = e.target.value;
                  setTeamQuery(val);
                  if (val.trim().length === 2) {
                    trackClientEvent("filter_used", {
                      properties: { filter: "club_search" },
                    });
                  }
                }}
                placeholder="Buscar clube..."
                aria-label="Filtrar por clube"
                className="min-w-0 flex-1 rounded-md border border-[#D0D5DD] bg-white px-3 py-2 text-xs text-[#111827] placeholder:text-[#6B7280] focus:border-[#0F3D2E] focus:outline-none"
              />
              <button
                type="button"
                onClick={() => setMobileFiltersOpen((v) => !v)}
                aria-expanded={mobileFiltersOpen}
                className={`inline-flex shrink-0 cursor-pointer items-center gap-1.5 rounded-md border px-3 py-2 text-xs font-semibold transition ${
                  mobileFiltersOpen || activeFilterCount > 0
                    ? "border-[#0F3D2E] bg-[#0F3D2E] text-white"
                    : "border-[#D0D5DD] bg-white text-[#111827]"
                }`}
              >
                <svg
                  aria-hidden="true"
                  viewBox="0 0 16 16"
                  className="h-3.5 w-3.5 fill-current"
                >
                  <path d="M2 3.5h12v1.5H2V3.5zm2 3.75h8v1.5H4v-1.5zm2 3.75h4v1.5H6V11z" />
                </svg>
                <span>
                  Filtros
                  {activeFilterCount > 0 ? ` (${activeFilterCount})` : ""}
                </span>
              </button>
            </div>

            {/* Filtros completos: sempre visíveis em >= sm, expansíveis no mobile */}
            <div
              className={`${mobileFiltersOpen ? "block" : "hidden"} space-y-2.5 sm:block`}
            >
              <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                <input
                  type="search"
                  value={teamQuery}
                  onChange={(e) => {
                    const val = e.target.value;
                    setTeamQuery(val);
                    if (val.trim().length === 2) {
                      trackClientEvent("filter_used", {
                        properties: { filter: "club_search" },
                      });
                    }
                  }}
                  placeholder="Buscar clube (ex.: Flamengo)"
                  aria-label="Filtrar por clube"
                  className="hidden rounded-md border border-[#D0D5DD] bg-white px-3 py-2 text-xs text-[#111827] placeholder:text-[#6B7280] focus:border-[#0F3D2E] focus:outline-none sm:block"
                />

                {!hideCompetitionFilter && (
                  <select
                    value={selectedCompetition}
                    onChange={(e) => {
                      setSelectedCompetition(e.target.value);
                      trackClientEvent("filter_used", {
                        properties: {
                          filter: "competition",
                          value: e.target.value || "all",
                        },
                      });
                    }}
                    aria-label="Filtrar por competição"
                    className="rounded-md border border-[#D0D5DD] bg-white px-3 py-2 text-xs text-[#111827] focus:border-[#0F3D2E] focus:outline-none"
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
                    onChange={(e) => {
                      setSelectedDateKey(e.target.value);
                      trackClientEvent("filter_used", {
                        properties: {
                          filter: "date",
                          value: e.target.value || "all",
                        },
                      });
                    }}
                    aria-label="Filtrar por data"
                    className="rounded-md border border-[#D0D5DD] bg-white px-3 py-2 text-xs text-[#111827] focus:border-[#0F3D2E] focus:outline-none"
                  >
                    <option value="">Todas as datas</option>
                    {availableDates.map((dk) => (
                      <option key={dk} value={dk}>
                        {formatBrasiliaDateLabel(
                          new Date(`${dk}T12:00:00-03:00`)
                        )}
                      </option>
                    ))}
                  </select>
                )}
              </div>

              <div className="flex flex-wrap gap-2">
                <FilterPill
                  active={onlyAvailableNow}
                  onClick={() => {
                    setOnlyAvailableNow((v) => !v);
                    trackClientEvent("filter_used", {
                      properties: { filter: "available_now" },
                    });
                  }}
                  label="Disponível agora"
                />
                <FilterPill
                  active={onlyMarathon}
                  onClick={() => {
                    setOnlyMarathon((v) => !v);
                    trackClientEvent("filter_used", {
                      properties: { filter: "marathon" },
                    });
                  }}
                  label={`Minha Maratona (${markedIds.length})`}
                />
                {availableDates.length > 1 && (
                  <FilterPill
                    active={onlyWeekend}
                    onClick={() => {
                      setOnlyWeekend((v) => !v);
                      trackClientEvent("filter_used", {
                        properties: { filter: "weekend" },
                      });
                    }}
                    label="Fim de semana"
                  />
                )}
                {!hidePlatformFilter && (
                  <>
                    <FilterPill
                      active={selectedPlatform === "youtube"}
                      onClick={() => {
                        setSelectedPlatform((p) =>
                          p === "youtube" ? "" : "youtube"
                        );
                        trackClientEvent("filter_used", {
                          properties: { filter: "platform", value: "youtube" },
                        });
                      }}
                      label="YouTube (gratuito)"
                    />
                    <FilterPill
                      active={selectedPlatform === "disney_plus"}
                      onClick={() => {
                        setSelectedPlatform((p) =>
                          p === "disney_plus" ? "" : "disney_plus"
                        );
                        trackClientEvent("filter_used", {
                          properties: {
                            filter: "platform",
                            value: "disney_plus",
                          },
                        });
                      }}
                      label="Disney+ (assinatura)"
                    />
                  </>
                )}

                {hasActiveFilters && (
                  <button
                    type="button"
                    onClick={resetFilters}
                    className="cursor-pointer rounded-md px-2.5 py-1.5 text-xs font-medium text-[#4B5563] underline underline-offset-4 hover:text-[#111827]"
                  >
                    Limpar filtros
                  </button>
                )}
              </div>
            </div>

            {feedbackError && (
              <p
                role="alert"
                className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-800"
              >
                {feedbackError}
              </p>
            )}
          </section>

          {/* Grade vertical por horário em fundo branco com divisórias finas */}
          <section aria-label="Lista de partidas">
            {timelineSlots.length === 0 ? (
              <div className="rounded-lg border border-[#E4E7EC] bg-[#F9FAFB] p-8 text-left">
                <p className="text-sm font-medium text-[#111827]">
                  {onlyMarathon
                    ? "Você ainda não marcou nenhuma partida nesta agenda."
                    : "Nenhuma partida encontrada para os filtros selecionados."}
                </p>
                {hasActiveFilters && (
                  <button
                    type="button"
                    onClick={resetFilters}
                    className="mt-3 cursor-pointer rounded-md border border-[#D0D5DD] bg-white px-3 py-1.5 text-xs font-semibold text-[#0F3D2E] hover:border-[#0F3D2E]"
                  >
                    Limpar filtros
                  </button>
                )}
              </div>
            ) : (
              <ol className="divide-y divide-[#E4E7EC] border-t border-b border-[#E4E7EC]">
                {timelineSlots.map((slot) => (
                  <li
                    key={slot.kickoffAt}
                    className="py-4 sm:grid sm:grid-cols-[88px_minmax(0,1fr)] sm:gap-4"
                  >
                    {/* Coluna dedicada de horário */}
                    <div className="mb-2 sm:mb-0">
                      <time
                        dateTime={slot.kickoffAt}
                        className="font-display text-2xl font-bold leading-none text-[#0F3D2E] tabular-nums"
                      >
                        {slot.timeLabel}
                      </time>
                      {availableDates.length > 1 && (
                        <p className="mt-0.5 text-xs text-[#4B5563] tabular-nums">
                          {formatBrasiliaShortDate(slot.kickoffAt)}
                        </p>
                      )}
                      {slot.minutesSincePreviousSlot !== null && (
                        <p className="mt-1 text-[11px] text-[#6B7280]">
                          {formatGapLabel(slot.minutesSincePreviousSlot)}
                        </p>
                      )}
                    </div>

                    {/* Partidas do mesmo horário */}
                    <div className="divide-y divide-[#F2F4F7]">
                      {slot.matches.map((match) => {
                        const primaryBroadcast = getPrimaryBroadcast(
                          match.broadcasts
                        );
                        const isMarked = markedSet.has(match.id);
                        const isSaving = Boolean(pendingIds[match.id]);

                        return (
                          <article
                            key={match.id}
                            className={`flex flex-col justify-between gap-3 py-3 first:pt-0 last:pb-0 sm:flex-row sm:items-center ${
                              isMarked
                                ? "-mx-2 rounded-md border-l-2 border-[#D97706] bg-[#FFFBEB] px-3 py-3"
                                : ""
                            }`}
                          >
                            <div className="min-w-0 space-y-1.5">
                              <div className="flex flex-wrap items-center gap-2 text-xs text-[#4B5563]">
                                <Link
                                  href={`/competicoes/${match.competition.slug}`}
                                  className="font-medium hover:text-[#0F3D2E] hover:underline"
                                >
                                  {match.competition.name}
                                </Link>
                                <span className="text-[#9CA3AF]">/</span>
                                <span>
                                  {getMatchStatusLabel(match.effectiveStatus)}
                                </span>
                              </div>

                              <h3 className="text-base font-bold text-[#111827] sm:text-lg">
                                <Link
                                  href={`/jogos/${match.slug}`}
                                  className="hover:text-[#0F3D2E] hover:underline"
                                >
                                  {match.homeTeam.name} x {match.awayTeam.name}
                                </Link>
                              </h3>

                              <div className="flex flex-wrap items-center gap-2">
                                <BroadcastBadge broadcast={primaryBroadcast} />
                              </div>
                            </div>

                            <div className="flex shrink-0 items-center sm:items-end">
                              <MarkMatchButton
                                isMarked={isMarked}
                                isSaving={isSaving}
                                onClick={() => toggleMarking(match.id)}
                              />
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
        </div>

        {/* Painel lateral vivo da Maratona (desktop) */}
        <aside
          aria-label="Resumo da sua maratona"
          className="space-y-4 rounded-lg border border-[#E4E7EC] bg-[#F2F4F7] p-4 lg:sticky lg:top-6"
        >
          <div className="flex items-baseline justify-between gap-2">
            <h2 className="font-display text-xl font-bold text-[#111827]">
              Sua Maratona
            </h2>
            <span className="text-xs font-semibold text-[#0F3D2E] tabular-nums">
              {marathonPreview.length}{" "}
              {marathonPreview.length === 1 ? "partida" : "partidas"}
            </span>
          </div>

          {marathonPreview.length === 0 ? (
            <p className="text-xs leading-relaxed text-[#4B5563]">
              Marque partidas na grade ao lado para montar sua sequência em
              horário de Brasília e acompanhar os intervalos entre jogos.
            </p>
          ) : (
            <ol className="space-y-2.5">
              {marathonPreview.map(({ match, transitionFromPrevious }) => (
                <li key={match.id} className="space-y-2">
                  {transitionFromPrevious && (
                    <p
                      className={`pl-3 text-[11px] font-medium ${
                        transitionFromPrevious.type === "overlap"
                          ? "border-l-2 border-[#D97706] text-[#92400E]"
                          : "border-l-2 border-[#D0D5DD] text-[#4B5563]"
                      }`}
                    >
                      {transitionFromPrevious.type === "overlap"
                        ? `Sobreposição de ${formatDurationMinutes(transitionFromPrevious.minutes)}`
                        : `${formatDurationMinutes(transitionFromPrevious.minutes)} livres entre partidas`}
                    </p>
                  )}

                  <div className="flex items-start justify-between gap-2 rounded-md border border-[#E4E7EC] bg-white p-2.5">
                    <div className="min-w-0">
                      <p className="font-display text-sm font-bold text-[#0F3D2E] tabular-nums">
                        {formatBrasiliaTime(match.effectiveKickoffAt)}
                      </p>
                      <p className="truncate text-xs font-semibold text-[#111827]">
                        {match.homeTeam.shortName} x {match.awayTeam.shortName}
                      </p>
                      <p className="truncate text-[11px] text-[#4B5563]">
                        {match.competition.shortName}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => toggleMarking(match.id)}
                      className="cursor-pointer text-[11px] font-medium text-[#6B7280] hover:text-[#111827]"
                    >
                      Remover
                    </button>
                  </div>
                </li>
              ))}
            </ol>
          )}

          <PushConsentBanner markedCount={markedIds.length} />

          <Link
            href="/minha-maratona"
            className="block w-full rounded-md border border-[#D0D5DD] bg-white px-3 py-2 text-center text-xs font-semibold text-[#111827] transition hover:border-[#0F3D2E] hover:text-[#0F3D2E]"
          >
            Abrir Minha Maratona completa
          </Link>
        </aside>
      </div>

      {/* Barra fixa discreta no mobile quando houver partidas marcadas */}
      {markedIds.length > 0 && (
        <div className="fixed inset-x-0 bottom-0 z-20 border-t border-[#D0D5DD] bg-white px-4 py-3 shadow-lg lg:hidden">
          <div className="mx-auto flex max-w-6xl items-center justify-between gap-3">
            <p className="text-xs font-semibold text-[#111827]">
              {markedIds.length}{" "}
              {markedIds.length === 1
                ? "partida na sua maratona"
                : "partidas na sua maratona"}
            </p>
            <Link
              href="/minha-maratona"
              className="rounded-md bg-[#0F3D2E] px-3.5 py-1.5 text-xs font-semibold text-white"
            >
              Ver sequência
            </Link>
          </div>
        </div>
      )}

      <AdSlotPlaceholder slotName="agenda-rodape" />
    </div>
  );
}
