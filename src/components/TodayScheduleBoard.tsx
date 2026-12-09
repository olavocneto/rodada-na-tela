"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { useMarkings } from "@/hooks/useMarkings";
import { trackClientEvent } from "@/lib/analytics/client";
import {
  buildMarathonSequence,
  formatDurationMinutes,
} from "@/lib/domain/marathon";
import {
  LocalShortDate,
  LocalTime,
  LocalTimezoneLabel,
} from "@/components/LocalDateTime";
import {
  buildTimelineSlots,
  filterMatches,
  formatBrasiliaDateLabel,
  formatGapLabel,
  getBrasiliaDateKey,
  getMatchStatusLabel,
  isMatchAvailableNow,
  isMatchFinished,
} from "@/lib/domain/schedule";
import type { Partida, Plataforma } from "@/lib/domain/types";
import { AdSlotPlaceholder } from "./AdSlotPlaceholder";
import { AnalyticsTracker } from "./AnalyticsTracker";
import { BroadcastBadgeList } from "./BroadcastBadge";
import { MarkMatchButton } from "./MarkMatchButton";
import { PushConsentBanner } from "./PushConsentBanner";

interface TodayScheduleBoardProps {
  matches: Partida[];
  dateLabelPtBr: string;
  generatedAtIso: string;
  hidePlatformFilter?: boolean;
  hideCompetitionFilter?: boolean;
  isHomePage?: boolean;
}

const PLATFORM_OPTIONS = [
  { value: "youtube", label: "YouTube (gratuito)" },
  { value: "tv_aberta", label: "TV Aberta (gratuito)" },
  { value: "disney_plus", label: "Disney+" },
  { value: "tv_fechada", label: "TV Fechada" },
  { value: "ppv", label: "Premiere / PPV" },
  { value: "streaming_pago", label: "Streaming" },
] as const;

const VALID_PLATFORMS = new Set<Plataforma>(
  PLATFORM_OPTIONS.map((opt) => opt.value)
);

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
  isHomePage = false,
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
  const [onlyFree, setOnlyFree] = useState<boolean>(false);
  const [onlyAvailableNow, setOnlyAvailableNow] = useState<boolean>(false);
  const [onlyWeekend, setOnlyWeekend] = useState<boolean>(false);
  const [onlyMarathon, setOnlyMarathon] = useState<boolean>(false);
  const [showFinished, setShowFinished] = useState<boolean>(false);
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState<boolean>(false);
  const [nowMs, setNowMs] = useState<number>(() =>
    new Date(generatedAtIso).getTime()
  );
  const hasHydratedUrlRef = useRef(false);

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

  useEffect(() => {
    const timer = window.setTimeout(() => {
      const params = new URLSearchParams(window.location.search);
      const clube = params.get("clube");
      const comp = params.get("comp");
      const data = params.get("data");
      const gratis = params.get("gratis") === "1";
      const plat = params.get("plat") as Plataforma | null;
      const agora = params.get("agora") === "1";
      const maratona = params.get("maratona") === "1";
      const fds = params.get("fds") === "1";

      if (clube) setTeamQuery(clube);
      if (comp) setSelectedCompetition(comp);
      if (data) setSelectedDateKey(data);
      if (gratis) {
        setOnlyFree(true);
        setSelectedPlatform("");
      } else if (plat && VALID_PLATFORMS.has(plat)) {
        setSelectedPlatform(plat);
      }
      if (agora) setOnlyAvailableNow(true);
      if (maratona) setOnlyMarathon(true);
      if (fds) setOnlyWeekend(true);

      hasHydratedUrlRef.current = true;
    }, 0);
    return () => window.clearTimeout(timer);
  }, []);

  useEffect(() => {
    if (!hasHydratedUrlRef.current) return;
    const params = new URLSearchParams();
    const trimmedQuery = teamQuery.trim();
    if (trimmedQuery) params.set("clube", trimmedQuery);
    if (selectedCompetition) params.set("comp", selectedCompetition);
    if (selectedDateKey) params.set("data", selectedDateKey);
    if (onlyFree) {
      params.set("gratis", "1");
    } else if (selectedPlatform) {
      params.set("plat", selectedPlatform);
    }
    if (onlyAvailableNow) params.set("agora", "1");
    if (onlyMarathon) params.set("maratona", "1");
    if (onlyWeekend) params.set("fds", "1");

    const query = params.toString();
    const nextUrl = query
      ? `${window.location.pathname}?${query}`
      : window.location.pathname;
    const currentUrl = `${window.location.pathname}${window.location.search}`;
    if (nextUrl !== currentUrl) {
      window.history.replaceState(null, "", nextUrl);
    }
  }, [
    teamQuery,
    selectedCompetition,
    selectedDateKey,
    onlyFree,
    selectedPlatform,
    onlyAvailableNow,
    onlyMarathon,
    onlyWeekend,
  ]);

  const referenceDate = useMemo(() => new Date(nowMs), [nowMs]);

  const activeBaseMatches = useMemo(
    () => matches.filter((m) => !isMatchFinished(m, referenceDate)),
    [matches, referenceDate]
  );

  const availableNowCount = useMemo(
    () =>
      activeBaseMatches.filter((m) => isMatchAvailableNow(m, referenceDate))
        .length,
    [activeBaseMatches, referenceDate]
  );

  const freeCount = useMemo(
    () =>
      activeBaseMatches.filter((m) =>
        m.broadcasts.some(
          (b) =>
            b.status === "confirmed" &&
            (b.platform === "youtube" || b.platform === "tv_aberta")
        )
      ).length,
    [activeBaseMatches]
  );

  const platformCounts = useMemo(() => {
    const counts: Record<Plataforma, number> = {
      youtube: 0,
      tv_aberta: 0,
      disney_plus: 0,
      tv_fechada: 0,
      ppv: 0,
      streaming_pago: 0,
    };
    for (const m of activeBaseMatches) {
      const seen = new Set<Plataforma>();
      for (const b of m.broadcasts) {
        if (b.status === "confirmed" && b.platform && !seen.has(b.platform)) {
          seen.add(b.platform);
          counts[b.platform] += 1;
        }
      }
    }
    return counts;
  }, [activeBaseMatches]);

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

  const allFilteredMatches = useMemo(() => {
    const base = filterMatches(
      matches,
      {
        dateKey: selectedDateKey || undefined,
        competitionSlug: selectedCompetition || undefined,
        teamQuery: teamQuery || undefined,
        freeOnly: onlyFree,
        platform: onlyFree ? undefined : selectedPlatform || undefined,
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
    onlyFree,
    selectedPlatform,
    onlyAvailableNow,
    onlyWeekend,
    onlyMarathon,
    markedSet,
    referenceDate,
  ]);

  const activeFilteredMatches = useMemo(
    () => allFilteredMatches.filter((m) => !isMatchFinished(m, referenceDate)),
    [allFilteredMatches, referenceDate]
  );

  const finishedFilteredMatches = useMemo(
    () => allFilteredMatches.filter((m) => isMatchFinished(m, referenceDate)),
    [allFilteredMatches, referenceDate]
  );

  const timelineSlots = useMemo(
    () => buildTimelineSlots(activeFilteredMatches),
    [activeFilteredMatches]
  );

  const marathonPreview = useMemo(() => {
    const marked = matches.filter((m) => markedSet.has(m.id));
    return buildMarathonSequence(marked, matches);
  }, [matches, markedSet]);

  const activeFilterCount = [
    selectedDateKey,
    selectedCompetition,
    teamQuery.trim(),
    onlyFree,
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
    setOnlyFree(false);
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
                {dateLabelPtBr} (<LocalTimezoneLabel />)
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
                  label={`Disponível agora (${availableNowCount})`}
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
                    {(freeCount > 0 || onlyFree) && (
                      <FilterPill
                        active={onlyFree}
                        onClick={() => {
                          setOnlyFree((v) => !v);
                          setSelectedPlatform("");
                          trackClientEvent("filter_used", {
                            properties: {
                              filter: "platform",
                              value: "free",
                            },
                          });
                        }}
                        label={`Grátis (${freeCount})`}
                      />
                    )}
                    {PLATFORM_OPTIONS.filter(
                      (opt) =>
                        platformCounts[opt.value] > 0 ||
                        selectedPlatform === opt.value
                    ).map((opt) => (
                      <FilterPill
                        key={opt.value}
                        active={!onlyFree && selectedPlatform === opt.value}
                        onClick={() => {
                          setOnlyFree(false);
                          setSelectedPlatform((p) =>
                            p === opt.value ? "" : opt.value
                          );
                          trackClientEvent("filter_used", {
                            properties: {
                              filter: "platform",
                              value: opt.value,
                            },
                          });
                        }}
                        label={`${opt.label} (${platformCounts[opt.value]})`}
                      />
                    ))}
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
          <section aria-label="Lista de partidas" className="space-y-4">
            {timelineSlots.length === 0 ? (
              !hasActiveFilters &&
              matches.length > 0 &&
              activeBaseMatches.length === 0 ? (
                <div className="space-y-3 rounded-lg border border-[#E4E7EC] bg-[#F9FAFB] p-8 text-left">
                  <p className="text-sm font-medium text-[#111827]">
                    {isHomePage
                      ? "As partidas de hoje já terminaram."
                      : "Todas as partidas desta agenda já foram encerradas."}
                  </p>
                  <div className="flex flex-wrap items-center gap-3">
                    {isHomePage && (
                      <Link
                        href="/jogos-de-amanha"
                        className="inline-flex items-center rounded-md bg-[#0F3D2E] px-4 py-2 text-xs font-semibold text-white transition hover:bg-[#14533E]"
                      >
                        Ver jogos de amanhã
                      </Link>
                    )}
                    {finishedFilteredMatches.length > 0 && !showFinished && (
                      <button
                        type="button"
                        onClick={() => setShowFinished(true)}
                        className="cursor-pointer rounded-md border border-[#D0D5DD] bg-white px-3 py-2 text-xs font-medium text-[#4B5563] transition hover:border-[#9CA3AF] hover:text-[#111827]"
                      >
                        Ver {finishedFilteredMatches.length}{" "}
                        {finishedFilteredMatches.length === 1
                          ? "encerrada"
                          : "encerradas"}{" "}
                        {isHomePage ? "de hoje" : ""}
                      </button>
                    )}
                  </div>
                </div>
              ) : (
                <div className="space-y-3 rounded-lg border border-[#E4E7EC] bg-[#F9FAFB] p-8 text-left">
                  <p className="text-sm font-medium text-[#111827]">
                    {onlyMarathon
                      ? "Você ainda não marcou nenhuma partida ativa nesta agenda."
                      : "Nenhuma partida encontrada para os filtros selecionados."}
                  </p>
                  <div className="flex flex-wrap items-center gap-3">
                    {hasActiveFilters && (
                      <button
                        type="button"
                        onClick={resetFilters}
                        className="cursor-pointer rounded-md border border-[#D0D5DD] bg-white px-3 py-1.5 text-xs font-semibold text-[#0F3D2E] hover:border-[#0F3D2E]"
                      >
                        Limpar filtros
                      </button>
                    )}
                  </div>
                </div>
              )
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
                        <LocalTime isoDate={slot.kickoffAt} />
                      </time>
                      {availableDates.length > 1 && (
                        <p className="mt-0.5 text-xs text-[#4B5563] tabular-nums">
                          <LocalShortDate isoDate={slot.kickoffAt} />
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
                        const isMarked = markedSet.has(match.id);
                        const isSaving = Boolean(pendingIds[match.id]);

                        return (
                          <article
                            key={match.id}
                            className={`grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-2.5 py-4 first:pt-0 last:pb-0 sm:gap-x-5 ${
                              isMarked
                                ? "-mx-3 rounded-lg border-l-[3px] border-[#D97706] bg-[#FFFBEB] px-3 py-4"
                                : ""
                            }`}
                          >
                            <div className="col-span-2 min-w-0 sm:col-span-1">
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

                              <h3 className="mt-1 font-display text-[22px] font-extrabold leading-[1.15] tracking-tight text-[#0B1320] sm:text-2xl">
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
                              </h3>
                            </div>

                            <div className="col-start-1 flex min-w-0 flex-wrap items-center gap-1.5">
                              <BroadcastBadgeList broadcasts={match.broadcasts} />
                            </div>

                            <div className="col-start-2 row-start-2 flex shrink-0 items-center justify-end sm:row-span-2 sm:row-start-1">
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

            {/* Controle discreto e lista de partidas encerradas */}
            {finishedFilteredMatches.length > 0 && !showFinished && (hasActiveFilters || timelineSlots.length > 0) && (
              <div className="flex items-center justify-between pt-1">
                {hasActiveFilters ? (
                  <p className="text-xs text-[#4B5563]">
                    {finishedFilteredMatches.length}{" "}
                    {finishedFilteredMatches.length === 1
                      ? "partida encerrada corresponde"
                      : "partidas encerradas correspondem"}{" "}
                    aos filtros —{" "}
                    <button
                      type="button"
                      onClick={() => setShowFinished(true)}
                      className="cursor-pointer font-semibold text-[#0F3D2E] underline underline-offset-4 hover:text-[#14533E]"
                    >
                      Mostrar
                    </button>
                  </p>
                ) : (
                  <button
                    type="button"
                    onClick={() => setShowFinished(true)}
                    className="cursor-pointer rounded-md border border-[#E4E7EC] bg-white px-3 py-1.5 text-xs font-medium text-[#4B5563] transition hover:border-[#D0D5DD] hover:text-[#111827]"
                  >
                    Ver {finishedFilteredMatches.length}{" "}
                    {finishedFilteredMatches.length === 1
                      ? "partida encerrada"
                      : "partidas encerradas"}
                  </button>
                )}
              </div>
            )}

            {showFinished && finishedFilteredMatches.length > 0 && (
              <div className="space-y-3 border-t border-[#E4E7EC] pt-5">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-xs font-semibold uppercase tracking-wide text-[#6B7280]">
                    Partidas encerradas ({finishedFilteredMatches.length})
                  </h3>
                  <button
                    type="button"
                    onClick={() => setShowFinished(false)}
                    className="cursor-pointer text-xs font-medium text-[#4B5563] underline underline-offset-4 hover:text-[#111827]"
                  >
                    Ocultar encerradas
                  </button>
                </div>

                <ul className="space-y-2">
                  {finishedFilteredMatches.map((match) => {
                    const isMarked = markedSet.has(match.id);
                    const isSaving = Boolean(pendingIds[match.id]);

                    return (
                      <li
                        key={match.id}
                        className="flex flex-col justify-between gap-3 rounded-md border border-[#E4E7EC] bg-[#F9FAFB] px-3.5 py-3 opacity-80 sm:flex-row sm:items-center"
                      >
                        <div className="min-w-0 space-y-1">
                          <div className="flex flex-wrap items-center gap-2 text-xs text-[#6B7280]">
                            <span className="font-display font-bold text-[#4B5563] tabular-nums">
                              {availableDates.length > 1 && (
                                <>
                                  <LocalShortDate
                                    isoDate={match.effectiveKickoffAt}
                                  />{" "}
                                </>
                              )}
                              <LocalTime isoDate={match.effectiveKickoffAt} />
                            </span>
                            <span className="text-[#9CA3AF]">/</span>
                            <Link
                              href={`/competicoes/${match.competition.slug}`}
                              className="font-medium hover:text-[#111827] hover:underline"
                            >
                              {match.competition.name}
                            </Link>
                            <span className="text-[#9CA3AF]">/</span>
                            <span>{getMatchStatusLabel("finished")}</span>
                          </div>

                          <p className="text-sm font-semibold text-[#374151]">
                            <Link
                              href={`/jogos/${match.slug}`}
                              className="hover:text-[#111827] hover:underline"
                            >
                              {match.homeTeam.name} x {match.awayTeam.name}
                            </Link>
                          </p>
                        </div>

                        {isMarked && (
                          <div className="flex shrink-0 items-center">
                            <MarkMatchButton
                              isMarked={true}
                              isSaving={isSaving}
                              onClick={() => toggleMarking(match.id)}
                              markedLabel="Desmarcar"
                            />
                          </div>
                        )}
                      </li>
                    );
                  })}
                </ul>
              </div>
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
                        <LocalTime isoDate={match.effectiveKickoffAt} />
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
