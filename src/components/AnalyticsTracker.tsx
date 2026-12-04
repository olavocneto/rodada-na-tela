"use client";

import { useEffect } from "react";
import { trackClientEvent } from "@/lib/analytics/client";
import { shouldRecordReturnEvent } from "@/lib/analytics/events";
import { getBrasiliaDateKey } from "@/lib/domain/schedule";

const LAST_VISIT_KEY = "rnt_last_visit_date_brt";

export function AnalyticsTracker({
  pageType,
  fixtureId,
}: {
  pageType: "schedule" | "match";
  fixtureId?: string;
}) {
  useEffect(() => {
    let cancelled = false;
    const todayBrt = getBrasiliaDateKey(new Date());
    let returnedFromDate: string | null = null;

    try {
      const previous = window.localStorage.getItem(LAST_VISIT_KEY);
      if (shouldRecordReturnEvent(previous, todayBrt)) {
        returnedFromDate = previous;
      }
      window.localStorage.setItem(LAST_VISIT_KEY, todayBrt);
    } catch {
      // Ignore storage errors in private browsing
    }

    const params = new URLSearchParams(window.location.search);
    const fromPush = params.get("from") === "push";
    const pathname = window.location.pathname;

    async function sendPageEvents() {
      // Send primary view event first so anonymous rnt_device_token cookie is issued once
      if (pageType === "match" && fixtureId) {
        await trackClientEvent("match_viewed", { fixtureId });
      } else {
        await trackClientEvent("schedule_viewed", {
          properties: { path: pathname },
        });
      }

      if (cancelled) return;

      if (fromPush) {
        await trackClientEvent("notification_opened", {
          fixtureId,
          properties: { path: pathname },
        });
      }

      if (returnedFromDate) {
        await trackClientEvent("user_returned_another_day", {
          properties: {
            previousDate: returnedFromDate,
            currentDate: todayBrt,
          },
        });
      }
    }

    void sendPageEvents();

    return () => {
      cancelled = true;
    };
  }, [pageType, fixtureId]);

  return null;
}
