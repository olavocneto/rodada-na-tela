import { describe, expect, it } from "vitest";
import {
  buildManualCorrectionRecords,
  detectBroadcastChangeEvent,
  resolveNeedsReviewAction,
  validateManualCorrectionInput,
} from "./corrections";

describe("Admin manual corrections & audit validation (#6)", () => {
  it("requires source, verifiedAt, and verifiedBy on every manual correction", () => {
    const missingSource = validateManualCorrectionInput({
      fixtureId: "fix-1",
      source: "   ",
      verifiedBy: "admin-1",
      verifiedAt: "2026-12-04T15:00:00.000Z",
      kickoffDateBrt: "2026-12-04",
      kickoffTimeBrt: "20:00",
    });
    expect(missingSource.ok).toBe(false);

    const valid = validateManualCorrectionInput({
      fixtureId: "fix-1",
      source: "Site oficial da CBF",
      verifiedBy: "admin-1",
      verifiedAt: "2026-12-04T15:00:00.000Z",
      kickoffDateBrt: "2026-12-04",
      kickoffTimeBrt: "20:00",
      broadcastStatus: "confirmed",
      platform: "youtube",
      channelName: "CazéTV",
      officialUrl: "https://www.youtube.com/@CazeTV",
      regionCode: "BR",
    });
    expect(valid.ok).toBe(true);
  });

  it("builds audited field-level manual_corrections records with Brasília-to-UTC conversion", () => {
    const records = buildManualCorrectionRecords({
      fixtureId: "fix-1",
      broadcastId: "bc-1",
      source: "YouTube CazéTV",
      verifiedBy: "admin-1",
      verifiedAt: "2026-12-04T15:00:00.000Z",
      kickoffDateBrt: "2026-12-04",
      kickoffTimeBrt: "20:00",
      broadcastStatus: "confirmed",
      platform: "youtube",
      channelName: "CazéTV",
      officialUrl: "https://www.youtube.com/@CazeTV",
      regionCode: "BR",
    });

    const kickoffRecord = records.find((r) => r.fieldName === "kickoff_at");
    expect(kickoffRecord).toMatchObject({
      entityType: "fixture",
      entityId: "fix-1",
      overrideValue: "2026-12-04T23:00:00.000Z",
      source: "YouTube CazéTV",
      verifiedBy: "admin-1",
      isActive: true,
    });

    const platformRecord = records.find((r) => r.fieldName === "platform");
    expect(platformRecord).toMatchObject({
      entityType: "broadcast",
      entityId: "bc-1",
      overrideValue: "youtube",
      source: "YouTube CazéTV",
    });
  });

  it("resolves needs_review either by accepting API values or keeping manual override", () => {
    const acceptApi = resolveNeedsReviewAction("accept_api", {
      syncedKickoffAt: "2026-12-05T22:00:00.000Z",
      syncedStatus: "postponed",
      effectiveKickoffAt: "2026-12-04T22:30:00.000Z",
      effectiveStatus: "scheduled",
    });
    expect(acceptApi).toEqual({
      deactivateOverrides: true,
      effectiveKickoffAt: "2026-12-05T22:00:00.000Z",
      effectiveStatus: "postponed",
      needsReview: false,
    });

    const keepOverride = resolveNeedsReviewAction("keep_override", {
      syncedKickoffAt: "2026-12-05T22:00:00.000Z",
      syncedStatus: "postponed",
      effectiveKickoffAt: "2026-12-04T22:30:00.000Z",
      effectiveStatus: "scheduled",
    });
    expect(keepOverride).toEqual({
      deactivateOverrides: false,
      effectiveKickoffAt: "2026-12-04T22:30:00.000Z",
      effectiveStatus: "scheduled",
      needsReview: false,
    });
  });

  it("detects broadcast changes for notification dispatch", () => {
    const ev = detectBroadcastChangeEvent({
      previousStatus: "unconfirmed",
      previousPlatform: null,
      previousUrl: null,
      nextStatus: "confirmed",
      nextPlatform: "youtube",
      nextUrl: "https://www.youtube.com/@CazeTV",
    });
    expect(ev?.eventType).toBe("broadcast_changed");
    expect(ev?.eventFingerprint).toContain("youtube");
  });
});
