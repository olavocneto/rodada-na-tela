import { createClient } from "@supabase/supabase-js";
import { recordServerAnalyticsEvent } from "../analytics/server";
import { getPlatformDisplay } from "../domain/schedule";
import type { Plataforma } from "../domain/types";
import type {
  ChangeDeliveryTarget,
  PushSubscriptionTarget,
  ReminderStoreAdapter,
} from "./reminders";

export function createSupabaseReminderStore(): ReminderStoreAdapter {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const secretKey = process.env.SUPABASE_SECRET_KEY;

  if (!url || !secretKey) {
    throw new Error(
      "NEXT_PUBLIC_SUPABASE_URL e SUPABASE_SECRET_KEY são obrigatórios."
    );
  }

  const supabase = createClient(url, secretKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  function formatBroadcastLabel(
    broadcasts: Array<{
      status: string;
      platform: Plataforma | null;
      channel_name: string | null;
    }>
  ): string | null {
    const confirmed = broadcasts.find(
      (b) => b.status === "confirmed" && b.platform !== null
    );
    if (!confirmed || !confirmed.platform) return null;
    const base = getPlatformDisplay(confirmed.platform).fullLabel;
    return confirmed.channel_name ? `${base} (${confirmed.channel_name})` : base;
  }

  async function fetchSubscriptionsByFixtureIds(fixtureIds: string[]) {
    if (fixtureIds.length === 0) {
      return {
        reminders: [] as Array<{ fixture_id: string; fan_device_id: string }>,
        subsByDevice: new Map<
          string,
          Array<{
            id: string;
            fan_device_id: string;
            endpoint: string;
            p256dh: string;
            auth: string;
          }>
        >(),
      };
    }

    const { data: reminders } = await supabase
      .from("fixture_reminders")
      .select("fixture_id, fan_device_id")
      .in("fixture_id", fixtureIds)
      .eq("is_active", true);

    if (!reminders || reminders.length === 0) {
      return { reminders: [], subsByDevice: new Map() };
    }

    const deviceIds = Array.from(
      new Set(reminders.map((r) => r.fan_device_id as string))
    );
    const { data: subs } = await supabase
      .from("push_subscriptions")
      .select("id, fan_device_id, endpoint, p256dh, auth")
      .in("fan_device_id", deviceIds)
      .eq("is_active", true);

    const subsByDevice = new Map<
      string,
      Array<{
        id: string;
        fan_device_id: string;
        endpoint: string;
        p256dh: string;
        auth: string;
      }>
    >();
    for (const s of subs ?? []) {
      const list = subsByDevice.get(s.fan_device_id as string) ?? [];
      list.push(s as {
        id: string;
        fan_device_id: string;
        endpoint: string;
        p256dh: string;
        auth: string;
      });
      subsByDevice.set(s.fan_device_id as string, list);
    }

    return {
      reminders: reminders as Array<{
        fixture_id: string;
        fan_device_id: string;
      }>,
      subsByDevice,
    };
  }

  return {
    async findUpcomingMarkedSubscriptions(startIso, endIso) {
      const { data: fixtures, error } = await supabase
        .from("fixtures")
        .select(
          `
          id,
          slug,
          effective_kickoff_at,
          home_team:teams!fixtures_home_team_id_fkey(name),
          away_team:teams!fixtures_away_team_id_fkey(name),
          broadcasts(status, platform, channel_name)
        `
        )
        .eq("effective_status", "scheduled")
        .gte("effective_kickoff_at", startIso)
        .lte("effective_kickoff_at", endIso);

      if (error || !fixtures || fixtures.length === 0) return [];

      const fixtureIds = fixtures.map((f) => f.id as string);
      const { reminders, subsByDevice } =
        await fetchSubscriptionsByFixtureIds(fixtureIds);

      if (reminders.length === 0 || subsByDevice.size === 0) return [];

      const fixtureMap = new Map(fixtures.map((f) => [f.id as string, f]));
      const targets: PushSubscriptionTarget[] = [];

      for (const rem of reminders) {
        const fix = fixtureMap.get(rem.fixture_id);
        const deviceSubs = subsByDevice.get(rem.fan_device_id) ?? [];
        if (!fix) continue;

        const homeName =
          (fix.home_team as unknown as { name?: string } | null)?.name ?? "";
        const awayName =
          (fix.away_team as unknown as { name?: string } | null)?.name ?? "";
        const broadcasts = (fix.broadcasts ?? []) as Array<{
          status: string;
          platform: Plataforma | null;
          channel_name: string | null;
        }>;

        for (const sub of deviceSubs) {
          targets.push({
            pushSubscriptionId: sub.id,
            fanDeviceId: sub.fan_device_id,
            endpoint: sub.endpoint,
            p256dh: sub.p256dh,
            auth: sub.auth,
            fixtureId: fix.id as string,
            fixtureSlug: fix.slug as string,
            matchTitle: `${homeName} x ${awayName}`,
            effectiveKickoffAt: fix.effective_kickoff_at as string,
            broadcastLabel: formatBroadcastLabel(broadcasts),
          });
        }
      }

      return targets;
    },

    async findUnprocessedChangeDeliveries() {
      const { data: events, error } = await supabase
        .from("fixture_change_events")
        .select(
          `
          id,
          fixture_id,
          event_type,
          event_fingerprint,
          fixture:fixtures!inner(
            id,
            slug,
            effective_kickoff_at,
            home_team:teams!fixtures_home_team_id_fkey(name),
            away_team:teams!fixtures_away_team_id_fkey(name),
            broadcasts(status, platform, channel_name)
          )
        `
        )
        .is("processed_at", null)
        .order("created_at", { ascending: true })
        .limit(50);

      if (error || !events || events.length === 0) {
        return { eventIds: [], targets: [] };
      }

      const eventIds = events.map((e) => e.id as string);
      const fixtureIds = Array.from(
        new Set(events.map((e) => e.fixture_id as string))
      );
      const { reminders, subsByDevice } =
        await fetchSubscriptionsByFixtureIds(fixtureIds);

      if (reminders.length === 0 || subsByDevice.size === 0) {
        return { eventIds, targets: [] };
      }

      const targets: ChangeDeliveryTarget[] = [];
      for (const ev of events) {
        const fix = ev.fixture as unknown as {
          id: string;
          slug: string;
          effective_kickoff_at: string;
          home_team: { name: string } | null;
          away_team: { name: string } | null;
          broadcasts: Array<{
            status: string;
            platform: Plataforma | null;
            channel_name: string | null;
          }>;
        };
        const matchTitle = `${fix.home_team?.name ?? ""} x ${fix.away_team?.name ?? ""}`;
        const broadcastLabel = formatBroadcastLabel(fix.broadcasts ?? []);

        const matchingReminders = reminders.filter(
          (r) => r.fixture_id === ev.fixture_id
        );
        for (const rem of matchingReminders) {
          const deviceSubs = subsByDevice.get(rem.fan_device_id) ?? [];
          for (const sub of deviceSubs) {
            targets.push({
              changeEventId: ev.id as string,
              eventType: ev.event_type as ChangeDeliveryTarget["eventType"],
              eventFingerprint: ev.event_fingerprint as string,
              pushSubscriptionId: sub.id,
              fanDeviceId: sub.fan_device_id,
              endpoint: sub.endpoint,
              p256dh: sub.p256dh,
              auth: sub.auth,
              fixtureId: fix.id,
              fixtureSlug: fix.slug,
              matchTitle,
              effectiveKickoffAt: fix.effective_kickoff_at,
              broadcastLabel,
            });
          }
        }
      }

      return { eventIds, targets };
    },

    async hasDelivery(
      pushSubscriptionId,
      fixtureId,
      eventType,
      eventFingerprint
    ) {
      const { data } = await supabase
        .from("notification_deliveries")
        .select("id")
        .eq("push_subscription_id", pushSubscriptionId)
        .eq("fixture_id", fixtureId)
        .eq("event_type", eventType)
        .eq("event_fingerprint", eventFingerprint)
        .maybeSingle();
      return Boolean(data);
    },

    async recordDelivery(input) {
      await supabase.from("notification_deliveries").upsert(
        {
          push_subscription_id: input.pushSubscriptionId,
          fixture_id: input.fixtureId,
          event_type: input.eventType,
          event_fingerprint: input.eventFingerprint,
          status: input.status,
          error_message: input.errorMessage ?? null,
          sent_at: new Date().toISOString(),
        },
        {
          onConflict:
            "push_subscription_id,fixture_id,event_type,event_fingerprint",
        }
      );

      if (input.status === "sent") {
        await recordServerAnalyticsEvent({
          eventName: "notification_sent",
          fanDeviceId: input.fanDeviceId ?? null,
          fixtureId: input.fixtureId,
          properties: { pushEventType: input.eventType },
        });
      }
    },

    async deactivateSubscription(pushSubscriptionId) {
      await supabase
        .from("push_subscriptions")
        .update({ is_active: false, updated_at: new Date().toISOString() })
        .eq("id", pushSubscriptionId);
    },

    async markChangeEventProcessed(changeEventId) {
      await supabase
        .from("fixture_change_events")
        .update({ processed_at: new Date().toISOString() })
        .eq("id", changeEventId);
    },
  };
}
