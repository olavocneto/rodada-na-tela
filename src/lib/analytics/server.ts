import fs from "node:fs/promises";
import path from "node:path";
import { createClient } from "@supabase/supabase-js";
import type { AnalyticsEventName } from "./events";

const LOCAL_ANALYTICS_PATH = path.join(
  process.cwd(),
  ".data",
  "analytics-events.json"
);

function getSupabaseSecretClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SECRET_KEY;
  if (!url || !key) return null;
  return createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

export async function recordServerAnalyticsEvent(params: {
  eventName: AnalyticsEventName;
  deviceToken?: string | null;
  fanDeviceId?: string | null;
  fixtureId?: string | null;
  properties?: Record<string, unknown>;
}) {
  const supabase = getSupabaseSecretClient();
  if (supabase) {
    let fanDeviceId = params.fanDeviceId ?? null;

    if (!fanDeviceId && params.deviceToken) {
      const { data: device } = await supabase
        .from("fan_devices")
        .upsert(
          {
            device_token: params.deviceToken,
            last_seen_at: new Date().toISOString(),
          },
          { onConflict: "device_token" }
        )
        .select("id")
        .single();
      fanDeviceId = (device?.id as string | undefined) ?? null;
    }

    await supabase.from("analytics_events").insert({
      fan_device_id: fanDeviceId,
      event_name: params.eventName,
      fixture_id: params.fixtureId ?? null,
      properties: params.properties ?? {},
    });
    return;
  }

  try {
    let existing: Array<Record<string, unknown>> = [];
    try {
      const raw = await fs.readFile(
        /*turbopackIgnore: true*/ LOCAL_ANALYTICS_PATH,
        "utf8"
      );
      existing = JSON.parse(raw) as Array<Record<string, unknown>>;
    } catch {
      existing = [];
    }
    existing.push({
      eventName: params.eventName,
      deviceToken: params.deviceToken ?? null,
      fanDeviceId: params.fanDeviceId ?? null,
      fixtureId: params.fixtureId ?? null,
      properties: params.properties ?? {},
      createdAt: new Date().toISOString(),
    });
    await fs.mkdir(/*turbopackIgnore: true*/ path.dirname(LOCAL_ANALYTICS_PATH), {
      recursive: true,
    });
    await fs.writeFile(
      /*turbopackIgnore: true*/ LOCAL_ANALYTICS_PATH,
      JSON.stringify(existing.slice(-500), null, 2),
      "utf8"
    );
  } catch {
    // Non-blocking analytics fallback
  }
}
