import { describe, expect, it } from "vitest";
import { createSeedMatchesForDate } from "@/lib/data/seed-fixtures";
import {
  brasiliaLocalToUtcIso,
  buildBreadcrumbJsonLd,
  buildSingleMatchJsonLd,
  buildSportsEventJsonLd,
  buildTimelineSlots,
  buildWebSiteJsonLd,
  filterMatches,
  formatBrasiliaIso,
  formatBrasiliaTime,
  formatLocalDateLabel,
  formatLocalShortDate,
  formatLocalTime,
  getBrasiliaDateKey,
  getBrasiliaDayUtcBounds,
  getBroadcastStateLabel,
  getEffectiveMatchStatus,
  getLatestDataTimestampIso,
  getPlatformDisplay,
  getTomorrowDateKey,
  getWeekendDateKeys,
  isMatchAvailableNow,
  isMatchFinished,
  pickNextHighlightMatch,
  resolveFixtureWithOverrides,
} from "./schedule";

describe("Brasília timezone & UTC boundaries", () => {
  it("converts Brasília local time to UTC and back consistently", () => {
    const utc = brasiliaLocalToUtcIso("2026-12-04", "21:30");
    expect(utc).toBe("2026-12-05T00:30:00.000Z");
    expect(formatBrasiliaTime(utc)).toBe("21:30");
    expect(getBrasiliaDateKey(new Date(utc))).toBe("2026-12-04");
  });

  it("formats match times and dates in the given user timezone", () => {
    const utc = "2026-12-05T00:30:00.000Z";
    expect(formatLocalTime(utc, "America/Sao_Paulo")).toBe("21:30");
    expect(formatLocalTime(utc, "America/Manaus")).toBe("20:30");
    expect(formatLocalTime(utc, "Europe/Lisbon")).toBe("00:30");
    expect(formatLocalShortDate(utc, "America/Manaus")).toBe("04/12");
    expect(formatLocalShortDate(utc, "Europe/Lisbon")).toBe("05/12");
    expect(formatLocalDateLabel(new Date(utc), "America/Manaus")).toContain(
      "4 de dezembro"
    );
  });

  it("computes exact 24h UTC bounds for a Brasília calendar date", () => {
    const bounds = getBrasiliaDayUtcBounds("2026-12-04");
    expect(bounds.startUtc).toBe("2026-12-04T03:00:00.000Z");
    expect(bounds.endUtc).toBe("2026-12-05T03:00:00.000Z");
  });
});

describe("Broadcast display & Disponível Agora rules", () => {
  it("clearly distinguishes all 6 Brazilian broadcast platforms", () => {
    expect(getPlatformDisplay("youtube").fullLabel).toBe("YouTube — gratuito");
    expect(getPlatformDisplay("disney_plus").fullLabel).toBe(
      "Disney+ — requer assinatura"
    );
    expect(getPlatformDisplay("tv_aberta").fullLabel).toBe(
      "TV Aberta — gratuito"
    );
    expect(getPlatformDisplay("tv_fechada").fullLabel).toBe(
      "TV Fechada — requer assinatura"
    );
    expect(getPlatformDisplay("ppv").fullLabel).toBe(
      "Pay-per-view — requer assinatura"
    );
    expect(getPlatformDisplay("streaming_pago").fullLabel).toBe(
      "Streaming — requer assinatura"
    );
  });

  it("hides matches confirmed without Brazil broadcast from public schedule filters", () => {
    const matches = createSeedMatchesForDate("2026-12-04");
    const visible = filterMatches(matches, {});
    expect(
      visible.some((m) =>
        m.broadcasts.every((b) => b.status === "not_on_supported_platforms")
      )
    ).toBe(false);
    expect(visible).toHaveLength(matches.length - 1);
  });

  it("exposes all three explicit broadcast states", () => {
    expect(getBroadcastStateLabel("confirmed")).toBe("Transmissão confirmada");
    expect(getBroadcastStateLabel("unconfirmed")).toBe(
      "Transmissão não confirmada"
    );
    expect(getBroadcastStateLabel("not_on_supported_platforms")).toBe(
      "Sem transmissão no Brasil"
    );
  });

  it("marks a match as Disponível Agora when confirmed and starting within 30 minutes or live", () => {
    const matches = createSeedMatchesForDate("2026-12-04");
    const confirmedMatch = matches[0]; // 13:30 BRT, Disney+ confirmed
    const notOnSupported = matches[4]; // 21:30 BRT, not_on_supported_platforms

    const twentyMinBefore = new Date(
      brasiliaLocalToUtcIso("2026-12-04", "13:10")
    );
    const fortyMinBefore = new Date(
      brasiliaLocalToUtcIso("2026-12-04", "12:50")
    );

    expect(isMatchAvailableNow(confirmedMatch, twentyMinBefore)).toBe(true);
    expect(isMatchAvailableNow(confirmedMatch, fortyMinBefore)).toBe(false);
    expect(
      isMatchAvailableNow(
        { ...notOnSupported, effectiveStatus: "live" },
        twentyMinBefore
      )
    ).toBe(false);
  });
});

describe("Manual overrides and upstream drift detection (ADR-0003)", () => {
  it("preserves manual kickoff override and flags needsReview when upstream API changes again", () => {
    const result = resolveFixtureWithOverrides({
      previousSyncedKickoffAt: "2026-12-04T19:00:00.000Z",
      previousSyncedStatus: "scheduled",
      incomingSyncedKickoffAt: "2026-12-05T20:00:00.000Z",
      incomingSyncedStatus: "scheduled",
      activeOverrides: [
        {
          entityType: "fixture",
          entityId: "f1",
          fieldName: "kickoff_at",
          overrideValue: "2026-12-04T19:30:00.000Z",
          source: "CBF",
          verifiedAt: "2026-12-03T12:00:00.000Z",
          verifiedBy: "admin-1",
          isActive: true,
        },
      ],
    });

    expect(result.effectiveKickoffAt).toBe("2026-12-04T19:30:00.000Z");
    expect(result.needsReview).toBe(true);
  });

  it("does not flag needsReview if upstream synced value did not drift", () => {
    const result = resolveFixtureWithOverrides({
      previousSyncedKickoffAt: "2026-12-04T19:00:00.000Z",
      previousSyncedStatus: "scheduled",
      incomingSyncedKickoffAt: "2026-12-04T19:00:00.000Z",
      incomingSyncedStatus: "scheduled",
      activeOverrides: [
        {
          entityType: "fixture",
          entityId: "f1",
          fieldName: "kickoff_at",
          overrideValue: "2026-12-04T19:30:00.000Z",
          source: "CBF",
          verifiedAt: "2026-12-03T12:00:00.000Z",
          verifiedBy: "admin-1",
          isActive: true,
        },
      ],
    });

    expect(result.effectiveKickoffAt).toBe("2026-12-04T19:30:00.000Z");
    expect(result.needsReview).toBe(false);
  });
});

describe("Marathon timeline, next highlight & SportsEvent JSON-LD", () => {
  it("groups matches chronologically by Brasília hour and computes slot gaps", () => {
    const matches = createSeedMatchesForDate("2026-12-04");
    const slots = buildTimelineSlots(matches);

    expect(slots.map((s) => s.timeLabel)).toEqual([
      "13:30",
      "15:30",
      "17:00",
      "19:30",
      "21:30",
    ]);
    expect(slots[0].minutesSincePreviousSlot).toBeNull();
    expect(slots[1].minutesSincePreviousSlot).toBe(120);
    expect(slots[2].minutesSincePreviousSlot).toBe(90);
    expect(slots[4].matches).toHaveLength(2);
  });

  it("picks the earliest upcoming match as hero highlight", () => {
    const matches = createSeedMatchesForDate("2026-12-04");
    const at14hBrt = new Date(brasiliaLocalToUtcIso("2026-12-04", "14:00"));
    const highlight = pickNextHighlightMatch(matches, at14hBrt);

    expect(highlight?.homeTeam.name).toBe("Bayern de Munique");
  });

  it("generates schema.org SportsEvent JSON-LD for all matches", () => {
    const matches = createSeedMatchesForDate("2026-12-04");
    const jsonLd = buildSportsEventJsonLd(matches, "https://rodadanatela.com.br");

    expect(jsonLd["@type"]).toBe("ItemList");
    expect(jsonLd.itemListElement).toHaveLength(matches.length);
    expect(jsonLd.itemListElement[0].item["@type"]).toBe("SportsEvent");
    expect(jsonLd.itemListElement[0].item.name).toBe("Arsenal x Liverpool");
    expect(jsonLd.itemListElement[0].item.broadcastOfEvent?.name).toBe(
      "ESPN / Disney+"
    );
  });
});

describe("Date windows & schedule filters (#3)", () => {
  it("computes tomorrow and upcoming weekend date keys in Brasília timezone", () => {
    const friday = new Date("2026-12-04T15:00:00.000Z"); // Sexta-feira BRT
    expect(getTomorrowDateKey(friday)).toBe("2026-12-05");
    expect(getWeekendDateKeys(friday)).toEqual(["2026-12-05", "2026-12-06"]);

    const sunday = new Date("2026-12-06T15:00:00.000Z"); // Domingo BRT
    expect(getWeekendDateKeys(sunday)).toEqual(["2026-12-05", "2026-12-06"]);
  });

  it("filters matches by competition, club, platform, and Disponível Agora", () => {
    const matches = createSeedMatchesForDate("2026-12-04");
    const at1310Brt = new Date(brasiliaLocalToUtcIso("2026-12-04", "13:10"));

    expect(
      filterMatches(matches, { competitionSlug: "campeonato-paulista" })
    ).toHaveLength(1);

    expect(filterMatches(matches, { teamQuery: "corinthians" })).toHaveLength(1);

    expect(filterMatches(matches, { platform: "youtube" })).toHaveLength(2);

    const availableNow = filterMatches(
      matches,
      { availableNow: true },
      at1310Brt
    );
    expect(availableNow).toHaveLength(1);
    expect(availableNow[0].homeTeam.name).toBe("Arsenal");
  });

  it("builds SportsEvent JSON-LD with -03:00 offset for an individual match page", () => {
    const match = createSeedMatchesForDate("2026-12-04")[1];
    const jsonLd = buildSingleMatchJsonLd(match, "https://rodadanatela.com.br");

    expect(jsonLd["@type"]).toBe("SportsEvent");
    expect(jsonLd.name).toBe("Bayern de Munique x Borussia Dortmund");
    expect(jsonLd.startDate).toMatch(/-03:00$/);
    expect(jsonLd.endDate).toMatch(/-03:00$/);
    expect(jsonLd.homeTeam.name).toBe("Bayern de Munique");
    expect(jsonLd.awayTeam.name).toBe("Borussia Dortmund");
    expect(jsonLd.url).toBe(
      `https://rodadanatela.com.br/jogos/${match.slug}`
    );
    expect(jsonLd.broadcastOfEvent?.name).toBe("CazéTV");
  });

  it("keeps America/Sao_Paulo calendar date between 21:00 and 23:59 BRT (after UTC midnight)", () => {
    const lateNightBrt = new Date("2026-12-11T01:30:00.000Z"); // 22:30 BRT on Dec 10
    expect(getBrasiliaDateKey(lateNightBrt)).toBe("2026-12-10");
    expect(formatBrasiliaIso("2026-12-11T01:30:00.000Z")).toBe(
      "2026-12-10T22:30:00-03:00"
    );
  });

  it("builds WebSite and BreadcrumbList JSON-LD and resolves latest data timestamp", () => {
    const website = buildWebSiteJsonLd("https://rodadanatela.com.br");
    expect(website["@type"]).toBe("WebSite");
    expect(website.url).toBe("https://rodadanatela.com.br/");

    const breadcrumb = buildBreadcrumbJsonLd(
      [
        { name: "Início", path: "/" },
        { name: "Flamengo", path: "/times/flamengo" },
      ],
      "https://rodadanatela.com.br"
    );
    expect(breadcrumb["@type"]).toBe("BreadcrumbList");
    expect(breadcrumb.itemListElement).toHaveLength(2);

    const matches = createSeedMatchesForDate("2026-12-04");
    matches[0].lastSyncedAt = "2026-12-04T14:00:00.000Z";
    expect(
      getLatestDataTimestampIso(matches, "2026-12-04T10:00:00.000Z")
    ).toBe("2026-12-04T14:00:00.000Z");

    const afterFinish = new Date(brasiliaLocalToUtcIso("2026-12-04", "16:00"));
    expect(getEffectiveMatchStatus(matches[0], afterFinish)).toBe("finished");
  });

  it("treats matches as finished when status is finished or kickoff + 120 min elapsed, keeping postponed/cancelled", () => {
    const matches = createSeedMatchesForDate("2026-12-04");
    const firstMatch = matches[0]; // 13:30 BRT

    const beforeFinish = new Date(brasiliaLocalToUtcIso("2026-12-04", "15:29"));
    const atFinish = new Date(brasiliaLocalToUtcIso("2026-12-04", "15:30"));

    expect(isMatchFinished(firstMatch, beforeFinish)).toBe(false);
    expect(isMatchFinished(firstMatch, atFinish)).toBe(true);
    expect(
      isMatchFinished({ ...firstMatch, effectiveStatus: "finished" }, beforeFinish)
    ).toBe(true);
    expect(
      isMatchFinished({ ...firstMatch, effectiveStatus: "postponed" }, atFinish)
    ).toBe(false);
    expect(
      isMatchFinished({ ...firstMatch, effectiveStatus: "cancelled" }, atFinish)
    ).toBe(false);
  });

  it("filters free-to-air matches (YouTube and TV Aberta) with freeOnly", () => {
    const matches = createSeedMatchesForDate("2026-12-04");
    const freeMatches = filterMatches(matches, { freeOnly: true });
    expect(freeMatches.length).toBeGreaterThan(0);
    expect(
      freeMatches.every((m) =>
        m.broadcasts.some(
          (b) =>
            b.status === "confirmed" &&
            (b.platform === "youtube" || b.platform === "tv_aberta")
        )
      )
    ).toBe(true);
  });

  it("handles day, month, and year rollovers accurately in America/Sao_Paulo", () => {
    // 23:59 BRT on Dec 31, 2026 = 02:59 UTC on Jan 1, 2027
    const beforeMidnightBrt = new Date("2027-01-01T02:59:00.000Z");
    // 00:01 BRT on Jan 1, 2027 = 03:01 UTC on Jan 1, 2027
    const afterMidnightBrt = new Date("2027-01-01T03:01:00.000Z");

    expect(getBrasiliaDateKey(beforeMidnightBrt)).toBe("2026-12-31");
    expect(getBrasiliaDateKey(afterMidnightBrt)).toBe("2027-01-01");

    // Month rollover: Jan 31 23:30 BRT -> Feb 1 00:00 BRT
    const endOfMonthBrt = new Date("2026-02-01T02:30:00.000Z");
    const startOfNextMonthBrt = new Date("2026-02-01T03:00:00.000Z");
    expect(getBrasiliaDateKey(endOfMonthBrt)).toBe("2026-01-31");
    expect(getBrasiliaDateKey(startOfNextMonthBrt)).toBe("2026-02-01");

    // Matches from Dec 31 do not leak into Jan 1 filter
    const dec31Matches = createSeedMatchesForDate("2026-12-31");
    const jan1Filtered = filterMatches(dec31Matches, {
      dateKey: getBrasiliaDateKey(afterMidnightBrt),
    });
    expect(jan1Filtered).toHaveLength(0);
  });
});
