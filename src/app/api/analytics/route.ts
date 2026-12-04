import crypto from "node:crypto";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { isValidAnalyticsEventName } from "@/lib/analytics/events";
import { recordServerAnalyticsEvent } from "@/lib/analytics/server";

const DEVICE_COOKIE_NAME = "rnt_device_token";
const ONE_YEAR_SECONDS = 60 * 60 * 24 * 365;

export async function POST(request: Request) {
  let body: {
    eventName?: unknown;
    fixtureId?: unknown;
    properties?: unknown;
  };
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return NextResponse.json({ error: "Payload inválido." }, { status: 400 });
  }

  const eventName = typeof body.eventName === "string" ? body.eventName : "";
  if (!isValidAnalyticsEventName(eventName)) {
    return NextResponse.json({ error: "Evento inválido." }, { status: 400 });
  }

  const fixtureId =
    typeof body.fixtureId === "string" && body.fixtureId.trim()
      ? body.fixtureId.trim()
      : null;
  const properties =
    body.properties &&
    typeof body.properties === "object" &&
    !Array.isArray(body.properties)
      ? (body.properties as Record<string, unknown>)
      : {};

  const cookieStore = await cookies();
  let deviceToken = cookieStore.get(DEVICE_COOKIE_NAME)?.value;
  let isNewCookie = false;
  if (!deviceToken) {
    deviceToken = crypto.randomUUID();
    isNewCookie = true;
  }

  await recordServerAnalyticsEvent({
    eventName,
    deviceToken,
    fixtureId,
    properties,
  });

  const response = NextResponse.json({ ok: true });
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
