import { revalidatePath } from "next/cache";
import { NextResponse } from "next/server";
import { searchBroadcastsWithGemini } from "@/lib/sync/gemini-broadcasts";
import { runBroadcastsSync } from "@/lib/sync/run-broadcasts-sync";
import { createSupabaseBroadcastSyncStore } from "@/lib/sync/supabase-broadcast-store";

export async function POST(request: Request) {
  const cronSecret = process.env.SYNC_CRON_SECRET || process.env.CRON_SECRET;
  const authHeader = request.headers.get("authorization");

  if (!cronSecret || authHeader !== `Bearer ${cronSecret}`) {
    return NextResponse.json({ error: "Não autorizado." }, { status: 401 });
  }

  const geminiApiKey = process.env.GEMINI_API_KEY;
  if (!geminiApiKey) {
    return NextResponse.json(
      { error: "GEMINI_API_KEY não configurada no servidor." },
      { status: 500 }
    );
  }

  const daysAheadEnv = Number(process.env.API_FOOTBALL_DAYS_AHEAD);
  const daysAhead =
    Number.isFinite(daysAheadEnv) && daysAheadEnv > 0 ? daysAheadEnv : 7;

  const store = createSupabaseBroadcastSyncStore();
  const result = await runBroadcastsSync({
    daysAhead,
    searchBatch: (batch) =>
      searchBroadcastsWithGemini(batch, { apiKey: geminiApiKey }),
    store,
  });

  if (result.status === "succeeded") {
    revalidatePath("/");
    revalidatePath("/jogos-de-amanha");
    revalidatePath("/jogos-do-fim-de-semana");
    revalidatePath("/jogos-no-youtube");
    revalidatePath("/jogos-na-disney-plus");
  }

  return NextResponse.json(result, {
    status: result.status === "succeeded" ? 200 : 502,
  });
}
