import { describe, expect, it } from "vitest";
import { resolveScheduleEmptyState } from "./empty-states";

describe("resolveScheduleEmptyState", () => {
  it("returns error state when hasError is true", () => {
    const state = resolveScheduleEmptyState({
      hasError: true,
      totalMatches: 0,
      activeMatchesCount: 0,
      finishedMatchesCount: 0,
      hasActiveFilters: false,
      onlyMarathon: false,
      context: "home",
    });
    expect(state?.kind).toBe("error");
    expect(state?.title).toBe(
      "Não foi possível carregar a programação. Tente novamente."
    );
    expect(state?.showRetry).toBe(true);
  });

  it("returns specific messages for home, competition, channel, and filters", () => {
    expect(
      resolveScheduleEmptyState({
        hasError: false,
        totalMatches: 0,
        activeMatchesCount: 0,
        finishedMatchesCount: 0,
        hasActiveFilters: false,
        onlyMarathon: false,
        context: "home",
      })?.title
    ).toBe("Não há partidas programadas para hoje.");

    expect(
      resolveScheduleEmptyState({
        hasError: false,
        totalMatches: 0,
        activeMatchesCount: 0,
        finishedMatchesCount: 0,
        hasActiveFilters: false,
        onlyMarathon: false,
        context: "competition",
      })?.title
    ).toBe(
      "Não existem partidas disponíveis para esta competição no período selecionado."
    );

    expect(
      resolveScheduleEmptyState({
        hasError: false,
        totalMatches: 0,
        activeMatchesCount: 0,
        finishedMatchesCount: 0,
        hasActiveFilters: false,
        onlyMarathon: false,
        context: "channel",
      })?.title
    ).toBe("Ainda não há transmissões confirmadas para estas partidas.");

    expect(
      resolveScheduleEmptyState({
        hasError: false,
        totalMatches: 5,
        activeMatchesCount: 0,
        finishedMatchesCount: 0,
        hasActiveFilters: true,
        onlyMarathon: false,
        context: "home",
      })?.title
    ).toBe("Não encontramos partidas com os filtros selecionados.");

    expect(
      resolveScheduleEmptyState({
        hasError: false,
        totalMatches: 3,
        activeMatchesCount: 0,
        finishedMatchesCount: 3,
        hasActiveFilters: false,
        onlyMarathon: false,
        context: "competition",
      })?.title
    ).toBe("Ainda não há partidas futuras disponíveis.");
  });
});
