import { describe, expect, it } from "vitest";
import {
  ANALYTICS_EVENT_NAMES,
  computeNorthStarRetention,
  isValidAnalyticsEventName,
  shouldRecordReturnEvent,
} from "./events";

describe("First-party analytics events & North Star metric (#8)", () => {
  it("defines all 10 required MVP product events", () => {
    expect(ANALYTICS_EVENT_NAMES).toHaveLength(10);
    expect(isValidAnalyticsEventName("schedule_viewed")).toBe(true);
    expect(isValidAnalyticsEventName("match_marked")).toBe(true);
    expect(isValidAnalyticsEventName("notification_sent")).toBe(true);
    expect(isValidAnalyticsEventName("manual_correction_applied")).toBe(true);
    expect(isValidAnalyticsEventName("unknown_event")).toBe(false);
  });

  it("detects return on another Brasília calendar day", () => {
    expect(shouldRecordReturnEvent(null, "2026-12-04")).toBe(false);
    expect(shouldRecordReturnEvent("2026-12-04", "2026-12-04")).toBe(false);
    expect(shouldRecordReturnEvent("2026-12-04", "2026-12-05")).toBe(true);
  });

  it("computes the North Star retention rate (marked + push granted + returned another day)", () => {
    const metrics = computeNorthStarRetention([
      { fanDeviceId: "d1", eventName: "match_marked" },
      { fanDeviceId: "d1", eventName: "notification_permission_granted" },
      { fanDeviceId: "d1", eventName: "user_returned_another_day" },
      { fanDeviceId: "d2", eventName: "match_marked" },
      { fanDeviceId: "d2", eventName: "notification_permission_granted" },
      { fanDeviceId: "d3", eventName: "match_marked" },
      { fanDeviceId: "d4", eventName: "schedule_viewed" },
    ]);

    expect(metrics.totalDevices).toBe(4);
    expect(metrics.totalDevicesWithMarking).toBe(3);
    expect(metrics.devicesMarkedAndPushGranted).toBe(2);
    expect(metrics.devicesNorthStarRetained).toBe(1);
    expect(metrics.northStarRatePct).toBe(25);
  });
});
