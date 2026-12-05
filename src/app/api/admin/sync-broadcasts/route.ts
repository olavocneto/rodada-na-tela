import { NextResponse } from "next/server";
import { getAuthenticatedAdmin } from "@/lib/admin/auth";
import { invalidateScheduleCaches } from "@/lib/admin/cache";
import { executeConfiguredBroadcastsSync } from "@/lib/sync/supabase-broadcast-store";

export async function POST(request: Request) {
  const admin = await getAuthenticatedAdmin();
  if (!admin) {
    return NextResponse.json({ error: "Não autorizado." }, { status: 401 });
  }

  let body: { fixtureId?: string; force?: boolean } = {};
  try {
    body = (await request.json()) as { fixtureId?: string; force?: boolean };
  } catch {
    // Empty body is valid for full-window sync
  }

  const execution = await executeConfiguredBroadcastsSync({
    jobName: body.fixtureId
      ? "sync-broadcasts-single"
      : "sync-broadcasts-manual",
    fixtureId: body.fixtureId,
    force: body.force ?? Boolean(body.fixtureId),
  });
  if (execution.missingApiKey) {
    return NextResponse.json(
      { error: "GEMINI_API_KEY não configurada no servidor." },
      { status: 500 }
    );
  }

  if (execution.result.status === "succeeded") {
    invalidateScheduleCaches();
  }

  return NextResponse.json(execution.result, {
    status: execution.result.status === "succeeded" ? 200 : 502,
  });
}
