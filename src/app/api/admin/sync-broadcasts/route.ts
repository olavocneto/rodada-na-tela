import { NextResponse } from "next/server";
import { getAuthenticatedAdmin } from "@/lib/admin/auth";
import { invalidateScheduleCaches } from "@/lib/admin/cache";
import { searchBroadcastsWithGemini } from "@/lib/sync/gemini-broadcasts";
import { runBroadcastsSync } from "@/lib/sync/run-broadcasts-sync";
import { createSupabaseBroadcastSyncStore } from "@/lib/sync/supabase-broadcast-store";

export async function POST(request: Request) {
  const admin = await getAuthenticatedAdmin();
  if (!admin) {
    return NextResponse.json({ error: "Não autorizado." }, { status: 401 });
  }

  const geminiApiKey = process.env.GEMINI_API_KEY;
  if (!geminiApiKey) {
    return NextResponse.json(
      { error: "GEMINI_API_KEY não configurada no servidor." },
      { status: 500 }
    );
  }

  let body: { fixtureId?: string; force?: boolean } = {};
  try {
    body = (await request.json()) as { fixtureId?: string; force?: boolean };
  } catch {
    // Empty body is valid for full-window sync
  }

  const daysAheadEnv = Number(process.env.API_FOOTBALL_DAYS_AHEAD);
  const daysAhead =
    Number.isFinite(daysAheadEnv) && daysAheadEnv > 0 ? daysAheadEnv : 7;

  const store = createSupabaseBroadcastSyncStore();
  const result = await runBroadcastsSync({
    jobName: body.fixtureId
      ? "sync-broadcasts-single"
      : "sync-broadcasts-manual",
    daysAhead,
    fixtureId: body.fixtureId,
    force: body.force ?? Boolean(body.fixtureId),
    searchBatch: (batch) =>
      searchBroadcastsWithGemini(batch, { apiKey: geminiApiKey }),
    store,
  });

  if (result.status === "succeeded") {
    invalidateScheduleCaches();
  }

  return NextResponse.json(result, {
    status: result.status === "succeeded" ? 200 : 502,
  });
}
