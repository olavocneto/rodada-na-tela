import { revalidatePath } from "next/cache";
import { NextResponse } from "next/server";
import { executeConfiguredBroadcastsSync } from "@/lib/sync/supabase-broadcast-store";

export async function POST(request: Request) {
  const cronSecret = process.env.SYNC_CRON_SECRET || process.env.CRON_SECRET;
  const authHeader = request.headers.get("authorization");

  if (!cronSecret || authHeader !== `Bearer ${cronSecret}`) {
    return NextResponse.json({ error: "Não autorizado." }, { status: 401 });
  }

  const execution = await executeConfiguredBroadcastsSync({
    jobName: "sync-broadcasts",
  });
  if (execution.missingApiKey) {
    return NextResponse.json(
      { error: "GEMINI_API_KEY não configurada no servidor." },
      { status: 500 }
    );
  }

  if (execution.result.status === "succeeded") {
    revalidatePath("/");
    revalidatePath("/jogos-de-amanha");
    revalidatePath("/jogos-do-fim-de-semana");
    revalidatePath("/jogos-no-youtube");
    revalidatePath("/jogos-na-disney-plus");
  }

  return NextResponse.json(execution.result, {
    status: execution.result.status === "succeeded" ? 200 : 502,
  });
}
