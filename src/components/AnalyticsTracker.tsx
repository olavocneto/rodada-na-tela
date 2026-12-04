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
    const todayBrt = getBrasiliaDateKey(new Date());
    try {
      const previous = window.localStorage.getItem(LAST_VISIT_KEY);
      if (shouldRecordReturnEvent(previous, todayBrt)) {
        trackClientEvent("user_returned_another_day", {
          properties: { previousDate: previous, currentDate: todayBrt },
        });
      }
      window.localStorage.setItem(LAST_VISIT_KEY, todayBrt);
    } catch {
      // Ignore storage errors in private browsing
    }

    const params = new URLSearchParams(window.location.search);
    if (params.get("from") === "push") {
      trackClientEvent("notification_opened", {
        fixtureId,
        properties: { path: window.location.pathname },
      });
    }

    if (pageType === "match" && fixtureId) {
      trackClientEvent("match_viewed", { fixtureId });
    } else {
      trackClientEvent("schedule_viewed", {
        properties: { path: window.location.pathname },
      });
    }
  }, [pageType, fixtureId]);

  return null;
}
