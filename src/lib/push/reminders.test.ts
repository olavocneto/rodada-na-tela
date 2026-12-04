import { describe, expect, it } from "vitest";
import {
  buildKickoffFingerprint,
  buildPushPayload,
  dispatchRemindersJob,
  getReminderWindowBounds,
  type ReminderStoreAdapter,
} from "./reminders";

describe("Reminder dispatch & idempotency (#7)", () => {
  it("computes 13-17 minute kickoff window and kickoff-specific fingerprint", () => {
    const now = new Date("2026-12-04T19:45:00.000Z"); // 16:45 BRT
    const bounds = getReminderWindowBounds(now);
    expect(bounds.startIso).toBe("2026-12-04T19:58:00.000Z");
    expect(bounds.endIso).toBe("2026-12-04T20:02:00.000Z");

    const fp1 = buildKickoffFingerprint("2026-12-04T20:00:00+00:00");
    const fp2 = buildKickoffFingerprint("2026-12-04T20:00:00.000Z");
    const fp3 = buildKickoffFingerprint("2026-12-04T21:00:00.000Z");
    expect(fp1).toBe(fp2);
    expect(fp1).not.toBe(fp3);
  });

  it("dispatches 15m kickoff and change-event notifications without duplicates and expires 410 Gone subscriptions", async () => {
    const deliveries = new Set<string>();
    const recordedStatuses: Array<{ key: string; status: string }> = [];
    const deactivatedSubs: string[] = [];
    const processedEvents: string[] = [];

    const store: ReminderStoreAdapter = {
      findUpcomingMarkedSubscriptions: async () => [
        {
          pushSubscriptionId: "sub-1",
          endpoint: "https://push.example/1",
          p256dh: "k1",
          auth: "a1",
          fixtureId: "fix-1",
          fixtureSlug: "flamengo-x-palmeiras",
          matchTitle: "Flamengo x Palmeiras",
          effectiveKickoffAt: "2026-12-04T20:00:00.000Z",
          broadcastLabel: "YouTube — gratuito",
        },
        {
          pushSubscriptionId: "sub-gone",
          endpoint: "https://push.example/gone",
          p256dh: "k2",
          auth: "a2",
          fixtureId: "fix-1",
          fixtureSlug: "flamengo-x-palmeiras",
          matchTitle: "Flamengo x Palmeiras",
          effectiveKickoffAt: "2026-12-04T20:00:00.000Z",
          broadcastLabel: "YouTube — gratuito",
        },
      ],
      findUnprocessedChangeDeliveries: async () => ({
        eventIds: ["ev-1", "ev-no-subs"],
        targets: [
          {
            changeEventId: "ev-1",
            pushSubscriptionId: "sub-1",
            endpoint: "https://push.example/1",
            p256dh: "k1",
            auth: "a1",
            fixtureId: "fix-2",
            fixtureSlug: "corinthians-x-sao-paulo",
            matchTitle: "Corinthians x São Paulo",
            effectiveKickoffAt: "2026-12-04T22:30:00.000Z",
            broadcastLabel: "Disney+ — requer assinatura",
            eventType: "postponed",
            eventFingerprint: "postponed:2026-12-04T22:30:00.000Z",
          },
        ],
      }),
      hasDelivery: async (subId, fixId, evType, fp) =>
        deliveries.has(`${subId}:${fixId}:${evType}:${fp}`),
      recordDelivery: async (input) => {
        const key = `${input.pushSubscriptionId}:${input.fixtureId}:${input.eventType}:${input.eventFingerprint}`;
        deliveries.add(key);
        recordedStatuses.push({ key, status: input.status });
      },
      deactivateSubscription: async (subId) => {
        deactivatedSubs.push(subId);
      },
      markChangeEventProcessed: async (evId) => {
        processedEvents.push(evId);
      },
    };

    const firstRun = await dispatchRemindersJob({
      now: new Date("2026-12-04T19:45:00.000Z"),
      store,
      sendPush: async (sub) => {
        if (sub.endpoint.endsWith("/gone")) {
          const err = new Error("Gone") as Error & { statusCode?: number };
          err.statusCode = 410;
          throw err;
        }
      },
    });

    expect(firstRun.sent).toBe(2);
    expect(firstRun.expired).toBe(1);
    expect(deactivatedSubs).toEqual(["sub-gone"]);
    expect(processedEvents).toEqual(["ev-1", "ev-no-subs"]);
    expect(recordedStatuses.map((r) => r.status)).toEqual([
      "sent",
      "expired",
      "sent",
    ]);

    // Second run inside the same 13-17m window must skip already-delivered notifications
    const secondRun = await dispatchRemindersJob({
      now: new Date("2026-12-04T19:46:00.000Z"),
      store,
      sendPush: async () => {},
    });
    expect(secondRun.sent).toBe(0);
    expect(secondRun.skipped).toBe(3);
  });

  it("formats Portuguese notification payloads for each event type", () => {
    const payload = buildPushPayload({
      eventType: "kickoff_15m",
      matchTitle: "Arsenal x Liverpool",
      kickoffTimeBrt: "13:30",
      url: "/jogos/arsenal-x-liverpool",
      broadcastLabel: "Disney+ — requer assinatura",
    });
    expect(payload.title).toContain("Arsenal x Liverpool");
    expect(payload.body).toContain("13:30");
    expect(payload.url).toBe("/jogos/arsenal-x-liverpool");
  });
});
