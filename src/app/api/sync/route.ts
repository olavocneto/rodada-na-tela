import { revalidatePath } from "next/cache";
import { NextResponse } from "next/server";
import { fetchApiFootballFixturesByDate } from "@/lib/sync/api-football";
import {
  createCachedFixturesFetcher,
  runFixturesSync,
} from "@/lib/sync/run-sync";
import { createSupabaseSyncStore } from "@/lib/sync/supabase-store";

export async function POST(request: Request) {
  const cronSecret = process.env.SYNC_CRON_SECRET || process.env.CRON_SECRET;
  const authHeader = request.headers.get("authorization");

  if (!cronSecret || authHeader !== `Bearer ${cronSecret}`) {
    return NextResponse.json({ error: "Não autorizado." }, { status: 401 });
  }

  const apiKey = process.env.API_FOOTBALL_KEY;
  if (!apiKey) {
    return NextResponse.json(
      { error: "API_FOOTBALL_KEY não configurada no servidor." },
      { status: 500 }
    );
  }

  const daysAheadEnv = Number(process.env.API_FOOTBALL_DAYS_AHEAD);
  const daysAhead =
    Number.isFinite(daysAheadEnv) && daysAheadEnv > 0 ? daysAheadEnv : undefined;

  const store = createSupabaseSyncStore();
  const result = await runFixturesSync({
    daysAhead,
    fetchFixturesByDate: createCachedFixturesFetcher({
      fetchFromApi: (dateKey) => fetchApiFootballFixturesByDate(dateKey, apiKey),
      store,
      useCache: process.env.API_FOOTBALL_USE_SUPABASE_CACHE === "true",
    }),
    store,
  });

  if (result.status === "succeeded") {
    revalidatePath("/");
    revalidatePath("/jogos-de-amanha");
    revalidatePath("/jogos-do-fim-de-semana");
  }

  return NextResponse.json(result, {
    status: result.status === "succeeded" ? 200 : 502,
  });
}
