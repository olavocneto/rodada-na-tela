"use client";

import type { AnalyticsEventName } from "./events";

export function trackClientEvent(
  eventName: AnalyticsEventName,
  payload?: {
    fixtureId?: string;
    properties?: Record<string, unknown>;
  }
): Promise<void> {
  if (typeof window === "undefined") return Promise.resolve();
  return fetch("/api/analytics", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      eventName,
      fixtureId: payload?.fixtureId,
      properties: payload?.properties ?? {},
    }),
    keepalive: true,
  })
    .then(() => undefined)
    .catch(() => undefined);
}
