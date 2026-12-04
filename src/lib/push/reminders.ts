import { formatBrasiliaTime } from "../domain/schedule";

export type NotificationEventType =
  | "kickoff_15m"
  | "kickoff_changed"
  | "postponed"
  | "cancelled"
  | "broadcast_changed";

export interface PushSubscriptionTarget {
  pushSubscriptionId: string;
  fanDeviceId?: string;
  endpoint: string;
  p256dh: string;
  auth: string;
  fixtureId: string;
  fixtureSlug: string;
  matchTitle: string;
  effectiveKickoffAt: string;
  broadcastLabel: string | null;
}

export interface ChangeDeliveryTarget extends PushSubscriptionTarget {
  changeEventId: string;
  eventType: Exclude<NotificationEventType, "kickoff_15m">;
  eventFingerprint: string;
}

export interface ReminderStoreAdapter {
  findUpcomingMarkedSubscriptions: (
    startIso: string,
    endIso: string
  ) => Promise<PushSubscriptionTarget[]>;
  findUnprocessedChangeDeliveries: () => Promise<{
    eventIds: string[];
    targets: ChangeDeliveryTarget[];
  }>;
  hasDelivery: (
    pushSubscriptionId: string,
    fixtureId: string,
    eventType: NotificationEventType,
    eventFingerprint: string
  ) => Promise<boolean>;
  recordDelivery: (input: {
    pushSubscriptionId: string;
    fanDeviceId?: string;
    fixtureId: string;
    eventType: NotificationEventType;
    eventFingerprint: string;
    status: "sent" | "failed" | "expired";
    errorMessage?: string;
  }) => Promise<void>;
  deactivateSubscription: (pushSubscriptionId: string) => Promise<void>;
  markChangeEventProcessed: (changeEventId: string) => Promise<void>;
}

export interface PushNotificationPayload {
  title: string;
  body: string;
  url: string;
}

export function getReminderWindowBounds(now: Date = new Date()): {
  startIso: string;
  endIso: string;
} {
  const startMs = now.getTime() + 13 * 60_000;
  const endMs = now.getTime() + 17 * 60_000;
  return {
    startIso: new Date(startMs).toISOString(),
    endIso: new Date(endMs).toISOString(),
  };
}

export function buildKickoffFingerprint(effectiveKickoffAt: string): string {
  return `kickoff_15m:${new Date(effectiveKickoffAt).toISOString()}`;
}

export function buildPushPayload(params: {
  eventType: NotificationEventType;
  matchTitle: string;
  kickoffTimeBrt: string;
  url: string;
  broadcastLabel: string | null;
}): PushNotificationPayload {
  const where = params.broadcastLabel
    ? `Transmissão: ${params.broadcastLabel}.`
    : "Confira onde assistir na agenda.";

  switch (params.eventType) {
    case "kickoff_15m":
      return {
        title: `Começa em 15 min: ${params.matchTitle}`,
        body: `Pontapé às ${params.kickoffTimeBrt} (BRT). ${where}`,
        url: params.url,
      };
    case "kickoff_changed":
      return {
        title: `Horário alterado: ${params.matchTitle}`,
        body: `Novo horário às ${params.kickoffTimeBrt} (BRT). Seu lembrete foi atualizado.`,
        url: params.url,
      };
    case "postponed":
      return {
        title: `Partida adiada: ${params.matchTitle}`,
        body: "Esta partida marcada foi adiada. Avisaremos quando houver nova data.",
        url: params.url,
      };
    case "cancelled":
      return {
        title: `Partida cancelada: ${params.matchTitle}`,
        body: "Esta partida marcada foi cancelada.",
        url: params.url,
      };
    case "broadcast_changed":
      return {
        title: `Transmissão atualizada: ${params.matchTitle}`,
        body: `${where} Horário: ${params.kickoffTimeBrt} (BRT).`,
        url: params.url,
      };
  }
}

export async function dispatchRemindersJob(params: {
  now?: Date;
  store: ReminderStoreAdapter;
  sendPush: (
    target: { endpoint: string; p256dh: string; auth: string },
    payload: PushNotificationPayload
  ) => Promise<void>;
}) {
  const now = params.now ?? new Date();
  const { startIso, endIso } = getReminderWindowBounds(now);

  let sent = 0;
  let failed = 0;
  let expired = 0;
  let skipped = 0;

  async function deliverOne(
    target: PushSubscriptionTarget,
    eventType: NotificationEventType,
    eventFingerprint: string
  ) {
    const alreadyDelivered = await params.store.hasDelivery(
      target.pushSubscriptionId,
      target.fixtureId,
      eventType,
      eventFingerprint
    );
    if (alreadyDelivered) {
      skipped += 1;
      return;
    }

    const payload = buildPushPayload({
      eventType,
      matchTitle: target.matchTitle,
      kickoffTimeBrt: formatBrasiliaTime(target.effectiveKickoffAt),
      url: `/jogos/${target.fixtureSlug}`,
      broadcastLabel: target.broadcastLabel,
    });

    try {
      await params.sendPush(
        {
          endpoint: target.endpoint,
          p256dh: target.p256dh,
          auth: target.auth,
        },
        payload
      );
      await params.store.recordDelivery({
        pushSubscriptionId: target.pushSubscriptionId,
        fanDeviceId: target.fanDeviceId,
        fixtureId: target.fixtureId,
        eventType,
        eventFingerprint,
        status: "sent",
      });
      sent += 1;
    } catch (err) {
      const statusCode =
        typeof err === "object" && err !== null && "statusCode" in err
          ? Number((err as { statusCode?: unknown }).statusCode)
          : undefined;
      const errorMessage =
        err instanceof Error ? err.message : "Erro ao enviar Web Push";

      if (statusCode === 404 || statusCode === 410) {
        await params.store.deactivateSubscription(target.pushSubscriptionId);
        await params.store.recordDelivery({
          pushSubscriptionId: target.pushSubscriptionId,
          fixtureId: target.fixtureId,
          eventType,
          eventFingerprint,
          status: "expired",
          errorMessage,
        });
        expired += 1;
      } else {
        await params.store.recordDelivery({
          pushSubscriptionId: target.pushSubscriptionId,
          fixtureId: target.fixtureId,
          eventType,
          eventFingerprint,
          status: "failed",
          errorMessage,
        });
        failed += 1;
      }
    }
  }

  const upcomingTargets =
    await params.store.findUpcomingMarkedSubscriptions(startIso, endIso);
  for (const target of upcomingTargets) {
    await deliverOne(
      target,
      "kickoff_15m",
      buildKickoffFingerprint(target.effectiveKickoffAt)
    );
  }

  const { eventIds, targets: changeTargets } =
    await params.store.findUnprocessedChangeDeliveries();
  for (const target of changeTargets) {
    await deliverOne(target, target.eventType, target.eventFingerprint);
  }

  for (const eventId of eventIds) {
    await params.store.markChangeEventProcessed(eventId);
  }

  return { sent, failed, expired, skipped };
}
