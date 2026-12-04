import { NextResponse } from "next/server";
import { getAuthenticatedAdmin } from "@/lib/admin/auth";
import { invalidateScheduleCaches } from "@/lib/admin/cache";
import { resolveNeedsReviewAction } from "@/lib/admin/corrections";
import type { SituacaoPartida } from "@/lib/domain/types";

export async function POST(request: Request) {
  const admin = await getAuthenticatedAdmin();
  if (!admin) {
    return NextResponse.json({ error: "Não autorizado." }, { status: 401 });
  }

  let body: { fixtureId?: string; action?: "accept_api" | "keep_override" };
  try {
    body = (await request.json()) as {
      fixtureId?: string;
      action?: "accept_api" | "keep_override";
    };
  } catch {
    return NextResponse.json({ error: "Payload inválido." }, { status: 400 });
  }

  if (
    !body.fixtureId ||
    (body.action !== "accept_api" && body.action !== "keep_override")
  ) {
    return NextResponse.json(
      { error: "Informe fixtureId e action (accept_api ou keep_override)." },
      { status: 400 }
    );
  }

  const { data: fixture, error } = await admin.supabase
    .from("fixtures")
    .select(
      "id, slug, synced_kickoff_at, synced_status, effective_kickoff_at, effective_status, competition:competitions(slug)"
    )
    .eq("id", body.fixtureId)
    .maybeSingle();

  if (error || !fixture) {
    return NextResponse.json(
      { error: "Partida não encontrada." },
      { status: 404 }
    );
  }

  const resolved = resolveNeedsReviewAction(body.action, {
    syncedKickoffAt: fixture.synced_kickoff_at as string,
    syncedStatus: fixture.synced_status as SituacaoPartida,
    effectiveKickoffAt: fixture.effective_kickoff_at as string,
    effectiveStatus: fixture.effective_status as SituacaoPartida,
  });

  if (resolved.deactivateOverrides) {
    const { error: deactErr } = await admin.supabase
      .from("manual_corrections")
      .update({ is_active: false })
      .eq("entity_type", "fixture")
      .eq("entity_id", fixture.id)
      .eq("is_active", true);
    if (deactErr) {
      return NextResponse.json({ error: deactErr.message }, { status: 500 });
    }
  }

  const { error: updateErr } = await admin.supabase
    .from("fixtures")
    .update({
      effective_kickoff_at: resolved.effectiveKickoffAt,
      effective_status: resolved.effectiveStatus,
      needs_review: resolved.needsReview,
      updated_at: new Date().toISOString(),
    })
    .eq("id", fixture.id);

  if (updateErr) {
    return NextResponse.json({ error: updateErr.message }, { status: 500 });
  }

  const compSlug =
    (fixture.competition as unknown as { slug?: string } | null)?.slug ?? null;
  invalidateScheduleCaches({
    competitionSlug: compSlug,
    matchSlug: fixture.slug as string,
  });

  return NextResponse.json({ ok: true });
}
