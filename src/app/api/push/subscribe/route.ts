import crypto from "node:crypto";
import { createClient } from "@supabase/supabase-js";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";

const DEVICE_COOKIE_NAME = "rnt_device_token";
const ONE_YEAR_SECONDS = 60 * 60 * 24 * 365;

function getSupabaseSecretClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SECRET_KEY;
  if (!url || !key) return null;
  return createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

export async function GET() {
  const vapidPublicKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY || null;
  const cookieStore = await cookies();
  const deviceToken = cookieStore.get(DEVICE_COOKIE_NAME)?.value;

  if (!deviceToken) {
    return NextResponse.json({ subscribed: false, vapidPublicKey });
  }

  const supabase = getSupabaseSecretClient();
  if (!supabase) {
    return NextResponse.json({ subscribed: false, vapidPublicKey });
  }

  const { data: device } = await supabase
    .from("fan_devices")
    .select("id")
    .eq("device_token", deviceToken)
    .maybeSingle();

  if (!device) {
    return NextResponse.json({ subscribed: false, vapidPublicKey });
  }

  const { data: subs } = await supabase
    .from("push_subscriptions")
    .select("id")
    .eq("fan_device_id", device.id)
    .eq("is_active", true)
    .limit(1);

  return NextResponse.json({
    subscribed: Boolean(subs && subs.length > 0),
    vapidPublicKey,
  });
}

export async function POST(request: Request) {
  let body: {
    endpoint?: string;
    keys?: { p256dh?: string; auth?: string };
  };
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return NextResponse.json({ error: "Payload inválido." }, { status: 400 });
  }

  const endpoint = body.endpoint?.trim() ?? "";
  const p256dh = body.keys?.p256dh?.trim() ?? "";
  const auth = body.keys?.auth?.trim() ?? "";

  if (!endpoint || !p256dh || !auth) {
    return NextResponse.json(
      { error: "Subscription Web Push incompleta." },
      { status: 400 }
    );
  }

  const cookieStore = await cookies();
  let deviceToken = cookieStore.get(DEVICE_COOKIE_NAME)?.value;
  let isNewCookie = false;
  if (!deviceToken) {
    deviceToken = crypto.randomUUID();
    isNewCookie = true;
  }

  const supabase = getSupabaseSecretClient();
  if (supabase) {
    const { data: device, error: devErr } = await supabase
      .from("fan_devices")
      .upsert(
        {
          device_token: deviceToken,
          last_seen_at: new Date().toISOString(),
        },
        { onConflict: "device_token" }
      )
      .select("id")
      .single();

    if (devErr || !device) {
      return NextResponse.json(
        { error: "Erro ao registrar dispositivo." },
        { status: 500 }
      );
    }

    const { error: subErr } = await supabase
      .from("push_subscriptions")
      .upsert(
        {
          fan_device_id: device.id,
          endpoint,
          p256dh,
          auth,
          is_active: true,
          updated_at: new Date().toISOString(),
        },
        { onConflict: "endpoint" }
      );

    if (subErr) {
      return NextResponse.json(
        { error: "Erro ao salvar assinatura de notificação." },
        { status: 500 }
      );
    }
  }

  const response = NextResponse.json({ ok: true, subscribed: true });
  if (isNewCookie) {
    response.cookies.set(DEVICE_COOKIE_NAME, deviceToken, {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: ONE_YEAR_SECONDS,
    });
  }
  return response;
}
