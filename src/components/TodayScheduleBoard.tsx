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
  resolveScheduleEmptyState,
  type ScheduleEmptyContext,
} from "@/lib/domain/empty-states";
import {
  buildTimelineSlots,
  filterMatches,
  formatBrasiliaDateLabel,
  formatBrasiliaTime,
  formatGapLabel,
  getBrasiliaDateKey,
  getEffectiveMatchStatus,
  getMatchStatusLabel,
  isMatchAvailableNow,
  isMatchFinished,
} from "@/lib/domain/schedule";
import type { Partida, Plataforma } from "@/lib/domain/types";
import { AnalyticsTracker } from "./AnalyticsTracker";
import { BroadcastBadgeList } from "./BroadcastBadge";
import { MarathonStoryModal } from "./MarathonStoryModal";
import { MarkMatchButton } from "./MarkMatchButton";
import { PushConsentBanner } from "./PushConsentBanner";

interface TodayScheduleBoardProps {
  matches: Partida[];
  dateLabelPtBr: string;
  generatedAtIso: string;
  lastUpdatedIso?: string;
  hasError?: boolean;
  emptyContext?: ScheduleEmptyContext;
  hidePlatformFilter?: boolean;
  hideCompetitionFilter?: boolean;
  isHomePage?: boolean;
}

type QuickViewMode = "all" | "free" | "now" | "marathon" | "weekend";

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

export function TodayScheduleBoard({
  matches,
  dateLabelPtBr,
  generatedAtIso,
  lastUpdatedIso,
  hasError = false,
  emptyContext,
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
  const [isStoryModalOpen, setIsStoryModalOpen] = useState<boolean>(false);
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

  const activeQuickView: QuickViewMode = onlyMarathon
    ? "marathon"
    : onlyAvailableNow
      ? "now"
      : onlyFree
        ? "free"
        : onlyWeekend
          ? "weekend"
          : "all";

  function selectQuickView(mode: QuickViewMode) {
    setOnlyFree(mode === "free");
    setOnlyAvailableNow(mode === "now");
    setOnlyMarathon(mode === "marathon");
    setOnlyWeekend(mode === "weekend");
    if (mode === "free") {
      setSelectedPlatform("");
    }
    if (mode !== "all") {
      trackClientEvent("filter_used", {
        properties: { filter: mode },
      });
    }
  }

  const extraSelectCount = [
    selectedDateKey,
    selectedCompetition,
    selectedPlatform,
  ].filter(Boolean).length;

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

  const quickTabs: { id: QuickViewMode; label: string; count?: number }[] = [
    { id: "all", label: "Todos", count: activeBaseMatches.length },
    ...(!hidePlatformFilter && (freeCount > 0 || onlyFree)
      ? [{ id: "free" as const, label: "Grátis", count: freeCount }]
      : []),
    ...(availableNowCount > 0 || onlyAvailableNow
      ? [{ id: "now" as const, label: "Agora", count: availableNowCount }]
      : []),
    ...(availableDates.length > 1
      ? [{ id: "weekend" as const, label: "Fim de semana" }]
      : []),
    { id: "marathon", label: "Maratona", count: markedIds.length },
  ];

  const availablePlatforms = PLATFORM_OPTIONS.filter(
    (opt) =>
      platformCounts[opt.value] > 0 || selectedPlatform === opt.value
  );

  const resolvedContext: ScheduleEmptyContext =
    emptyContext ??
    (isHomePage
      ? "home"
      : hideCompetitionFilter
        ? "competition"
        : hidePlatformFilter
          ? "channel"
          : "tomorrow");

  const emptyState = resolveScheduleEmptyState({
    hasError,
    totalMatches: matches.length,
    activeMatchesCount: activeFilteredMatches.length,
    finishedMatchesCount: finishedFilteredMatches.length,
    hasActiveFilters,
    onlyMarathon,
    context: resolvedContext,
  });

  const allActiveUnconfirmed =
    !hasError &&
    activeFilteredMatches.length > 0 &&
    activeFilteredMatches.every(
      (m) => !m.broadcasts.some((b) => b.status === "confirmed")
    );

  return (
    <div className="space-y-6 pb-[calc(5rem+env(safe-area-inset-bottom,0px))] lg:pb-0">
      <AnalyticsTracker pageType="schedule" />

      <div className="grid grid-cols-1 gap-8 lg:grid-cols-[minmax(0,1fr)_340px] lg:items-start">
        {/* Coluna principal da grade */}
        <div className="min-w-0 space-y-5">
          {/* Controles unificados: abas segmentadas + busca e seletores */}
          <section aria-label="Filtros da agenda" className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              {/* Controle segmentado conectado (sem parede de botões) */}
              <div
                role="tablist"
                aria-label="Visualização rápida da agenda"
                className="inline-flex max-w-full items-center overflow-x-auto overscroll-x-contain rounded-lg border border-hairline bg-subtle p-1"
              >
                {quickTabs.map((tab) => {
                  const active = activeQuickView === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      onClick={() => selectQuickView(tab.id)}
                      className={`shrink-0 cursor-pointer rounded-md px-3.5 py-1.5 text-sm font-semibold transition-[color,background-color,transform] duration-100 ease-out active:scale-[0.97] ${
                        active
                          ? "bg-surface text-pitch shadow-xs"
                          : "text-muted hover:text-ink"
                      }`}
                    >
                      <span>{tab.label}</span>
                      {typeof tab.count === "number" && (
                        <span
                          className={`ml-1.5 tabular-nums ${
                            active ? "text-pitch" : "text-muted"
                          }`}
                        >
                          {tab.count}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>

              <div className="flex flex-col items-start gap-0.5 sm:items-end">
                <p className="text-sm text-muted first-letter:uppercase">
                  {dateLabelPtBr} (<LocalTimezoneLabel />)
                </p>
                <p className="text-xs text-muted tabular-nums">
                  {hasError
                    ? "Atualização indisponível no momento"
                    : `Atualizado às ${formatBrasiliaTime(lastUpdatedIso ?? generatedAtIso)} (horário de Brasília)`}
                </p>
              </div>
            </div>

            {/* Busca + Seletores */}
            <div className="flex flex-col gap-2.5 sm:flex-row sm:flex-wrap sm:items-center">
              <div className="flex items-center gap-2 sm:min-w-[220px] sm:flex-1">
                <div className="relative min-w-0 flex-1">
                  <svg
                    aria-hidden="true"
                    viewBox="0 0 16 16"
                    className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 fill-none stroke-muted"
                    strokeWidth="1.6"
                  >
                    <circle cx="7" cy="7" r="4.5" />
                    <path strokeLinecap="round" d="m10.5 10.5 3 3" />
                  </svg>
                  <input
                    type="search"
                    enterKeyHint="search"
                    autoCapitalize="none"
                    autoCorrect="off"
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
                    className="w-full rounded-md border border-hairline bg-surface py-2 pr-3 pl-9 text-sm text-ink placeholder:text-muted focus:border-pitch focus:outline-none"
                  />
                </div>

                <button
                  type="button"
                  onClick={() => setMobileFiltersOpen((v) => !v)}
                  aria-expanded={mobileFiltersOpen}
                  className={`inline-flex shrink-0 cursor-pointer items-center gap-1.5 rounded-md border px-3 py-2 text-sm font-semibold transition-[color,background-color,border-color,transform] duration-100 ease-out active:scale-[0.97] sm:hidden ${
                    mobileFiltersOpen || extraSelectCount > 0
                      ? "border-pitch bg-pitch text-on-pitch"
                      : "border-hairline bg-surface text-ink"
                  }`}
                >
                  <span>
                    Filtros
                    {extraSelectCount > 0 ? ` (${extraSelectCount})` : ""}
                  </span>
                </button>
              </div>

              <div
                className={`${mobileFiltersOpen ? "grid" : "hidden"} gap-2.5 sm:flex sm:flex-wrap sm:items-center`}
              >
                {!hidePlatformFilter && availablePlatforms.length > 0 && (
                  <select
                    value={onlyFree ? "" : selectedPlatform}
                    onChange={(e) => {
                      const val = e.target.value as Plataforma | "";
                      setOnlyFree(false);
                      setSelectedPlatform(val);
                      trackClientEvent("filter_used", {
                        properties: {
                          filter: "platform",
                          value: val || "all",
                        },
                      });
                    }}
                    aria-label="Filtrar por plataforma"
                    className="rounded-md border border-hairline bg-surface py-2 pr-8 pl-3 text-sm text-ink focus:border-pitch focus:outline-none"
                  >
                    <option value="">Todas as plataformas</option>
                    {availablePlatforms.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label} ({platformCounts[opt.value]})
                      </option>
                    ))}
                  </select>
                )}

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
                    className="rounded-md border border-hairline bg-surface py-2 pr-8 pl-3 text-sm text-ink focus:border-pitch focus:outline-none"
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
                    className="rounded-md border border-hairline bg-surface py-2 pr-8 pl-3 text-sm text-ink focus:border-pitch focus:outline-none"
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

                {hasActiveFilters && (
                  <button
                    type="button"
                    onClick={resetFilters}
                    className="cursor-pointer justify-self-start px-2 py-1.5 text-sm font-semibold text-pitch underline underline-offset-4 transition-colors duration-150 hover:text-pitch-hover"
                  >
                    Limpar filtros
                  </button>
                )}
              </div>
            </div>

            {feedbackError && (
              <p
                role="alert"
                className="rounded-md border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-800"
              >
                {feedbackError}
              </p>
            )}
          </section>

          {/* Folha de horários em superfície branca limpa */}
          <section aria-label="Lista de partidas" className="space-y-4">
            {allActiveUnconfirmed && (
              <p className="rounded-md border border-hairline bg-subtle px-4 py-2.5 text-sm text-muted">
                Ainda não há transmissões confirmadas para estas partidas.
              </p>
            )}
            {emptyState ? (
              <div
                role={emptyState.kind === "error" ? "alert" : undefined}
                className={`space-y-4 rounded-lg border bg-surface p-6 sm:p-8 ${
                  emptyState.kind === "error"
                    ? "border-red-200"
                    : "border-hairline"
                }`}
              >
                <div className="space-y-1.5">
                  <p className="text-base font-semibold text-ink">
                    {emptyState.title}
                  </p>
                  <p className="text-sm text-muted">{emptyState.description}</p>
                </div>
                <div className="flex flex-wrap items-center gap-3">
                  {emptyState.showRetry && (
                    <button
                      type="button"
                      onClick={() => window.location.reload()}
                      className="cursor-pointer rounded-md bg-pitch px-4 py-2 text-sm font-semibold text-on-pitch transition-colors duration-150 hover:bg-pitch-hover"
                    >
                      Tentar novamente
                    </button>
                  )}
                  {emptyState.showClearFilters && (
                    <button
                      type="button"
                      onClick={resetFilters}
                      className="cursor-pointer rounded-md bg-pitch px-4 py-2 text-sm font-semibold text-on-pitch transition-colors duration-150 hover:bg-pitch-hover"
                    >
                      Limpar filtros
                    </button>
                  )}
                  {emptyState.showFinishedToggle && !showFinished && (
                    <button
                      type="button"
                      onClick={() => setShowFinished(true)}
                      className="cursor-pointer rounded-md border border-hairline bg-surface px-4 py-2 text-sm font-semibold text-ink transition-colors duration-150 hover:border-pitch hover:text-pitch"
                    >
                      Ver {finishedFilteredMatches.length}{" "}
                      {finishedFilteredMatches.length === 1
                        ? "encerrada"
                        : "encerradas"}
                    </button>
                  )}
                  {emptyState.relatedLinks.map((link) => (
                    <Link
                      key={link.href}
                      href={link.href}
                      className="inline-flex items-center rounded-md border border-hairline bg-subtle px-4 py-2 text-sm font-semibold text-ink transition-colors duration-150 hover:border-pitch hover:text-pitch"
                    >
                      {link.label}
                    </Link>
                  ))}
                </div>
              </div>
            ) : (
              <ol className="divide-y divide-hairline overflow-hidden rounded-lg border border-hairline bg-surface">
                {timelineSlots.map((slot) => (
                  <li
                    key={slot.kickoffAt}
                    className="sm:grid sm:grid-cols-[104px_minmax(0,1fr)]"
                  >
                    {/* Coluna de horário */}
                    <div className="flex items-baseline justify-between border-b border-hairline bg-subtle/50 px-4 py-2.5 sm:block sm:border-r sm:border-b-0 sm:px-4 sm:py-5">
                      <time
                        dateTime={slot.kickoffAt}
                        className="font-display text-2xl font-extrabold leading-none text-pitch tabular-nums"
                      >
                        <LocalTime isoDate={slot.kickoffAt} />
                      </time>
                      <div className="flex items-center gap-2 sm:mt-1.5 sm:block">
                        {availableDates.length > 1 && (
                          <p className="text-sm text-muted tabular-nums">
                            <LocalShortDate isoDate={slot.kickoffAt} />
                          </p>
                        )}
                        {slot.minutesSincePreviousSlot !== null && (
                          <p className="text-sm text-muted">
                            {formatGapLabel(slot.minutesSincePreviousSlot)}
                          </p>
                        )}
                      </div>
                    </div>

                    {/* Partidas do mesmo horário */}
                    <div className="divide-y divide-hairline">
                      {slot.matches.map((match) => {
                        const isMarked = markedSet.has(match.id);
                        const isSaving = Boolean(pendingIds[match.id]);
                        const effectiveStatus = getEffectiveMatchStatus(
                          match,
                          referenceDate
                        );
                        const isLive = effectiveStatus === "live";
                        const isPostponed = effectiveStatus === "postponed";
                        const isCancelled = effectiveStatus === "cancelled";

                        return (
                          <article
                            key={match.id}
                            className={`grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-2.5 px-4 py-4 transition-colors duration-150 sm:px-5 ${
                              isMarked
                                ? "border-l-[3px] border-l-gold-border bg-gold-bg"
                                : "hover:bg-canvas/55"
                            }`}
                          >
                            <div className="col-span-2 min-w-0 sm:col-span-1">
                              <div className="flex flex-wrap items-center gap-2 text-sm text-muted">
                                <Link
                                  href={`/competicoes/${match.competition.slug}`}
                                  className="font-medium text-muted transition-colors duration-150 hover:text-pitch hover:underline"
                                >
                                  {match.competition.name}
                                </Link>
                                <span
                                  aria-hidden="true"
                                  className="text-hairline-strong"
                                >
                                  /
                                </span>
                                <span
                                  className={
                                    isLive
                                      ? "font-semibold text-[#B91C1C]"
                                      : isPostponed
                                        ? "inline-flex items-center rounded border border-gold-border bg-gold-bg px-1.5 py-0.5 text-xs font-semibold text-gold-ink"
                                        : isCancelled
                                          ? "inline-flex items-center rounded border border-red-200 bg-red-50 px-1.5 py-0.5 text-xs font-semibold text-red-800"
                                          : "text-muted"
                                  }
                                >
                                  {getMatchStatusLabel(effectiveStatus)}
                                </span>
                              </div>

                              <h3 className="mt-1 font-display text-2xl font-extrabold leading-[1.12] tracking-[-0.015em] text-ink">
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
                              </h3>
                            </div>

                            <div className="col-start-1 min-w-0">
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

            {/* Controle discreto para partidas encerradas */}
            {finishedFilteredMatches.length > 0 &&
              !showFinished &&
              (hasActiveFilters || timelineSlots.length > 0) && (
                <div className="pt-1">
                  {hasActiveFilters ? (
                    <p className="text-sm text-muted">
                      {finishedFilteredMatches.length}{" "}
                      {finishedFilteredMatches.length === 1
                        ? "partida encerrada corresponde"
                        : "partidas encerradas correspondem"}{" "}
                      aos filtros.{" "}
                      <button
                        type="button"
                        onClick={() => setShowFinished(true)}
                        className="cursor-pointer font-semibold text-pitch underline underline-offset-4 transition-colors duration-150 hover:text-pitch-hover"
                      >
                        Mostrar encerradas
                      </button>
                    </p>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setShowFinished(true)}
                      className="cursor-pointer text-sm font-semibold text-muted underline underline-offset-4 transition-colors duration-150 hover:text-ink"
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
              <div className="space-y-3 pt-4">
                <div className="flex items-center justify-between gap-2">
                  <h2 className="font-display text-2xl font-bold tracking-tight text-ink">
                    Partidas encerradas ({finishedFilteredMatches.length})
                  </h2>
                  <button
                    type="button"
                    onClick={() => setShowFinished(false)}
                    className="cursor-pointer text-sm font-semibold text-muted underline underline-offset-4 transition-colors duration-150 hover:text-ink"
                  >
                    Ocultar encerradas
                  </button>
                </div>

                <ul className="divide-y divide-hairline overflow-hidden rounded-lg border border-hairline bg-surface/80">
                  {finishedFilteredMatches.map((match) => {
                    const isMarked = markedSet.has(match.id);
                    const isSaving = Boolean(pendingIds[match.id]);

                    return (
                      <li
                        key={match.id}
                        className="flex flex-col justify-between gap-3 px-4 py-3.5 opacity-80 sm:flex-row sm:items-center"
                      >
                        <div className="min-w-0 space-y-1">
                          <div className="flex flex-wrap items-center gap-2 text-sm text-muted">
                            <span className="font-display text-base font-bold text-ink tabular-nums">
                              {availableDates.length > 1 && (
                                <>
                                  <LocalShortDate
                                    isoDate={match.effectiveKickoffAt}
                                  />{" "}
                                </>
                              )}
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
                              className="font-medium hover:text-ink hover:underline"
                            >
                              {match.competition.name}
                            </Link>
                            <span
                              aria-hidden="true"
                              className="text-hairline-strong"
                            >
                              /
                            </span>
                            <span>{getMatchStatusLabel("finished")}</span>
                          </div>

                          <p className="text-base font-semibold text-ink">
                            <Link
                              href={`/jogos/${match.slug}`}
                              className="hover:text-pitch hover:underline"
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

        {/* Painel lateral da Maratona em superfície neutra suave */}
        <aside
          aria-label="Resumo da sua maratona"
          className="space-y-5 rounded-lg border border-hairline bg-subtle p-5 text-ink lg:sticky lg:top-20"
        >
          <div className="flex items-baseline justify-between gap-2 border-b border-hairline pb-3.5">
            <h2 className="font-display text-2xl font-extrabold tracking-tight text-ink">
              Sua Maratona
            </h2>
            <span className="text-sm font-semibold text-pitch tabular-nums">
              {marathonPreview.length}{" "}
              {marathonPreview.length === 1 ? "jogo" : "jogos"}
            </span>
          </div>

          {marathonPreview.length === 0 ? (
            <div className="space-y-2.5 text-sm leading-relaxed text-muted">
              <p>
                Marque os jogos na grade para montar sua sequência do dia,
                evitar choques de horário e gerar um card pronto para os Stories.
              </p>
            </div>
          ) : (
            <ol className="divide-y divide-hairline">
              {marathonPreview.map(({ match, transitionFromPrevious }) => (
                <li
                  key={match.id}
                  className="space-y-2 py-3 first:pt-0 last:pb-0"
                >
                  {transitionFromPrevious && (
                    <p
                      className={`border-l-2 pl-2.5 text-sm font-medium ${
                        transitionFromPrevious.type === "overlap"
                          ? "border-gold-border text-gold-ink"
                          : "border-hairline-strong text-muted"
                      }`}
                    >
                      {transitionFromPrevious.type === "overlap"
                        ? `Sobreposição de ${formatDurationMinutes(transitionFromPrevious.minutes)}`
                        : `${formatDurationMinutes(transitionFromPrevious.minutes)} livres`}
                    </p>
                  )}

                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="font-display text-base font-bold text-pitch tabular-nums">
                        <LocalTime isoDate={match.effectiveKickoffAt} />
                      </p>
                      <p className="truncate text-base font-semibold text-ink">
                        {match.homeTeam.shortName} x {match.awayTeam.shortName}
                      </p>
                      <p className="truncate text-sm text-muted">
                        {match.competition.shortName}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => toggleMarking(match.id)}
                      className="shrink-0 cursor-pointer pt-0.5 text-sm font-medium text-muted transition-colors duration-150 hover:text-ink"
                    >
                      Remover
                    </button>
                  </div>
                </li>
              ))}
            </ol>
          )}

          <PushConsentBanner markedCount={markedIds.length} />

          <div className="space-y-2.5 border-t border-hairline pt-4">
            {marathonPreview.length > 0 ? (
              <>
                <button
                  type="button"
                  onClick={() => setIsStoryModalOpen(true)}
                  className="inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-md bg-pitch px-4 py-2.5 text-sm font-semibold text-on-pitch transition-colors duration-150 hover:bg-pitch-hover"
                >
                  <svg
                    aria-hidden="true"
                    viewBox="0 0 16 16"
                    className="h-4 w-4 fill-none stroke-current"
                    strokeWidth="1.7"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      d="M11 5.5a2 2 0 1 0 0-4 2 2 0 0 0 0 4Zm-6 4a2 2 0 1 0 0-4 2 2 0 0 0 0 4Zm6 5a2 2 0 1 0 0-4 2 2 0 0 0 0 4ZM6.7 8.5l2.6 1.5m0-4-2.6 1.5"
                    />
                  </svg>
                  <span>Compartilhar Story</span>
                </button>
                <Link
                  href="/minha-maratona"
                  className="block w-full py-1.5 text-center text-sm font-medium text-muted underline underline-offset-4 transition-colors duration-150 hover:text-ink"
                >
                  Abrir Minha Maratona completa
                </Link>
              </>
            ) : (
              <Link
                href="/minha-maratona"
                className="block w-full rounded-md border border-hairline-strong bg-surface px-4 py-2.5 text-center text-sm font-semibold text-ink transition-colors duration-150 hover:border-pitch hover:text-pitch"
              >
                Ver Minha Maratona
              </Link>
            )}
          </div>
        </aside>
      </div>

      {/* Barra fixa no mobile quando houver partidas marcadas */}
      {markedIds.length > 0 && (
        <div className="fixed inset-x-0 bottom-0 z-20 border-t border-white/14 bg-pitch px-4 pt-3 pb-[calc(0.75rem+env(safe-area-inset-bottom,0px))] text-on-pitch shadow-lg lg:hidden">
          <div className="mx-auto flex max-w-6xl items-center justify-between gap-3">
            <p className="text-sm font-semibold text-on-pitch tabular-nums">
              {markedIds.length}{" "}
              {markedIds.length === 1
                ? "jogo na maratona"
                : "jogos na maratona"}
            </p>
            <Link
              href="/minha-maratona"
              className="rounded-md bg-gold px-4 py-2 text-sm font-bold text-ink transition-transform duration-100 ease-out active:scale-[0.97]"
            >
              Ver sequência
            </Link>
          </div>
        </div>
      )}

      {isStoryModalOpen && (
        <MarathonStoryModal
          onClose={() => setIsStoryModalOpen(false)}
          sequence={marathonPreview}
          mode="all"
        />
      )}
    </div>
  );
}
