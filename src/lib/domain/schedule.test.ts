import { describe, expect, it } from "vitest";
import { createSeedMatchesForDate } from "@/lib/data/seed-fixtures";
import {
  brasiliaLocalToUtcIso,
  buildSportsEventJsonLd,
  buildTimelineSlots,
  formatBrasiliaTime,
  getBrasiliaDateKey,
  getBrasiliaDayUtcBounds,
  getBroadcastStateLabel,
  getPlatformDisplay,
  isMatchAvailableNow,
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

  it("computes exact 24h UTC bounds for a Brasília calendar date", () => {
    const bounds = getBrasiliaDayUtcBounds("2026-12-04");
    expect(bounds.startUtc).toBe("2026-12-04T03:00:00.000Z");
    expect(bounds.endUtc).toBe("2026-12-05T03:00:00.000Z");
  });
});

describe("Broadcast display & Disponível Agora rules", () => {
  it("clearly distinguishes YouTube (free) and Disney+ (subscription)", () => {
    expect(getPlatformDisplay("youtube").fullLabel).toBe("YouTube — gratuito");
    expect(getPlatformDisplay("disney_plus").fullLabel).toBe(
      "Disney+ — requer assinatura"
    );
  });

  it("exposes all three explicit broadcast states", () => {
    expect(getBroadcastStateLabel("confirmed")).toBe("Transmissão confirmada");
    expect(getBroadcastStateLabel("unconfirmed")).toBe(
      "Transmissão não confirmada"
    );
    expect(getBroadcastStateLabel("not_on_supported_platforms")).toBe(
      "Fora do YouTube/Disney+"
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
    expect(jsonLd.itemListElement[0].item.broadcastOfEvent?.url).toBe(
      "https://www.disneyplus.com/pt-br"
    );
  });
});
