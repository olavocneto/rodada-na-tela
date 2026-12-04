import crypto from "node:crypto";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { getMarkedFixtureIds, setFixtureMarking } from "@/lib/data/repository";

const DEVICE_COOKIE_NAME = "rnt_device_token";
const ONE_YEAR_SECONDS = 60 * 60 * 24 * 365;

export async function GET() {
  const cookieStore = await cookies();
  const deviceToken = cookieStore.get(DEVICE_COOKIE_NAME)?.value;

  if (!deviceToken) {
    return NextResponse.json({ markedFixtureIds: [] });
  }

  const markedFixtureIds = await getMarkedFixtureIds(deviceToken);
  return NextResponse.json({ markedFixtureIds });
}

export async function POST(request: Request) {
  let body: { fixtureId?: unknown; marked?: unknown };
  try {
    body = (await request.json()) as { fixtureId?: unknown; marked?: unknown };
  } catch {
    return NextResponse.json(
      { error: "Payload JSON inválido." },
      { status: 400 }
    );
  }

  const fixtureId =
    typeof body.fixtureId === "string" ? body.fixtureId.trim() : "";
  const marked = typeof body.marked === "boolean" ? body.marked : null;

  if (!fixtureId || marked === null) {
    return NextResponse.json(
      { error: "Informe fixtureId (string) e marked (boolean)." },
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

  const markedFixtureIds = await setFixtureMarking({
    deviceToken,
    fixtureId,
    marked,
  });

  const response = NextResponse.json({ markedFixtureIds });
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
