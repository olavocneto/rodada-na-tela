import { NextResponse } from "next/server";
import { isValidDateKeyBrt } from "@/lib/instagram/planner";
import type { InstagramPublishTarget } from "@/lib/instagram/publish";
import { executeConfiguredInstagramPublish } from "@/lib/instagram/supabase-store";

export const maxDuration = 60;

interface PublishRequestBody {
  dateKeyBrt?: string;
  targets?: unknown;
  dryRun?: boolean;
  force?: boolean;
}

function parseTargets(value: unknown): InstagramPublishTarget[] | null {
  if (value === undefined) return ["feed", "story"];
  if (!Array.isArray(value)) return null;
  const valid: InstagramPublishTarget[] = [];
  for (const item of value) {
    if (item !== "feed" && item !== "story") return null;
    valid.push(item);
  }
  return valid.length > 0 ? valid : null;
}

export async function POST(request: Request) {
  const cronSecret = process.env.SYNC_CRON_SECRET || process.env.CRON_SECRET;
  const authHeader = request.headers.get("authorization");

  if (!cronSecret || authHeader !== `Bearer ${cronSecret}`) {
    return NextResponse.json({ error: "Não autorizado." }, { status: 401 });
  }

  let body: PublishRequestBody = {};
  try {
    body = (await request.json()) as PublishRequestBody;
  } catch {
    // Empty body is valid for scheduled cron execution
  }

  if (body.dateKeyBrt !== undefined && !isValidDateKeyBrt(body.dateKeyBrt)) {
    return NextResponse.json(
      { error: "Parâmetro dateKeyBrt inválido. Use o formato YYYY-MM-DD." },
      { status: 400 }
    );
  }

  const targets = parseTargets(body.targets);
  if (!targets) {
    return NextResponse.json(
      { error: "Parâmetro targets inválido. Use ['feed', 'story']." },
      { status: 400 }
    );
  }

  const execution = await executeConfiguredInstagramPublish({
    jobName: "instagram-daily-publish",
    dateKeyBrt: body.dateKeyBrt,
    targets,
    dryRun: Boolean(body.dryRun),
    force: Boolean(body.force),
  });

  if (execution.missingCredentials) {
    return NextResponse.json({ error: execution.error }, { status: 500 });
  }

  return NextResponse.json(execution.result, {
    status: execution.result.status === "failed" ? 502 : 200,
  });
}
