"use client";

import type { AnalyticsEventName } from "./events";

export function trackClientEvent(
  eventName: AnalyticsEventName,
  payload?: {
    fixtureId?: string;
    properties?: Record<string, unknown>;
  }
) {
  if (typeof window === "undefined") return;
  fetch("/api/analytics", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      eventName,
      fixtureId: payload?.fixtureId,
      properties: payload?.properties ?? {},
    }),
    keepalive: true,
  }).catch(() => {});
}
