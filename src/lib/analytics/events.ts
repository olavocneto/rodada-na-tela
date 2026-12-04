export const ANALYTICS_EVENT_NAMES = [
  "schedule_viewed",
  "match_viewed",
  "filter_used",
  "match_marked",
  "notification_permission_granted",
  "notification_sent",
  "notification_opened",
  "user_returned_another_day",
  "watch_clicked",
  "manual_correction_applied",
] as const;

export type AnalyticsEventName = (typeof ANALYTICS_EVENT_NAMES)[number];

const EVENT_NAME_SET = new Set<string>(ANALYTICS_EVENT_NAMES);

export function isValidAnalyticsEventName(
  name: string
): name is AnalyticsEventName {
  return EVENT_NAME_SET.has(name);
}

export function shouldRecordReturnEvent(
  previousVisitDateKeyBrt: string | null,
  currentDateKeyBrt: string
): boolean {
  if (!previousVisitDateKeyBrt) return false;
  return previousVisitDateKeyBrt !== currentDateKeyBrt;
}

export function computeNorthStarRetention(
  events: Array<{ fanDeviceId: string | null; eventName: string }>
) {
  const allDevices = new Set<string>();
  const markedDevices = new Set<string>();
  const pushGrantedDevices = new Set<string>();
  const returnedDevices = new Set<string>();

  for (const ev of events) {
    if (!ev.fanDeviceId) continue;
    allDevices.add(ev.fanDeviceId);
    if (ev.eventName === "match_marked") markedDevices.add(ev.fanDeviceId);
    if (ev.eventName === "notification_permission_granted") {
      pushGrantedDevices.add(ev.fanDeviceId);
    }
    if (ev.eventName === "user_returned_another_day") {
      returnedDevices.add(ev.fanDeviceId);
    }
  }

  let devicesMarkedAndPushGranted = 0;
  let devicesNorthStarRetained = 0;

  for (const deviceId of markedDevices) {
    if (pushGrantedDevices.has(deviceId)) {
      devicesMarkedAndPushGranted += 1;
      if (returnedDevices.has(deviceId)) {
        devicesNorthStarRetained += 1;
      }
    }
  }

  const totalDevices = allDevices.size;
  const totalDevicesWithMarking = markedDevices.size;
  const northStarRatePct =
    totalDevices === 0
      ? 0
      : Number(((devicesNorthStarRetained / totalDevices) * 100).toFixed(2));

  return {
    totalDevices,
    totalDevicesWithMarking,
    devicesMarkedAndPushGranted,
    devicesNorthStarRetained,
    northStarRatePct,
  };
}
