import { NextResponse } from "next/server";
import { recordServerAnalyticsEvent } from "@/lib/analytics/server";
import { getAuthenticatedAdmin } from "@/lib/admin/auth";
import { invalidateScheduleCaches } from "@/lib/admin/cache";
import {
  buildManualCorrectionRecords,
  detectBroadcastChangeEvent,
  validateManualCorrectionInput,
  type ManualCorrectionInput,
} from "@/lib/admin/corrections";
import { detectFixtureChanges } from "@/lib/sync/api-football";
import type { EstadoTransmissao, Plataforma, SituacaoPartida } from "@/lib/domain/types";

export async function POST(request: Request) {
  const admin = await getAuthenticatedAdmin();
  if (!admin) {
    return NextResponse.json({ error: "Não autorizado." }, { status: 401 });
  }

  let body: Omit<ManualCorrectionInput, "verifiedBy">;
  try {
    body = (await request.json()) as Omit<ManualCorrectionInput, "verifiedBy">;
  } catch {
    return NextResponse.json({ error: "Payload inválido." }, { status: 400 });
  }

  const input: ManualCorrectionInput = {
    ...body,
    verifiedBy: admin.userId,
    verifiedAt: body.verifiedAt || new Date().toISOString(),
  };

  const validation = validateManualCorrectionInput(input);
  if (!validation.ok) {
    return NextResponse.json({ error: validation.error }, { status: 400 });
  }

  const { data: fixture, error: fixErr } = await admin.supabase
    .from("fixtures")
    .select(
      "id, slug, effective_kickoff_at, effective_status, competition:competitions(slug), broadcasts(id, status, platform, official_url, channel_name, region_code)"
    )
    .eq("id", input.fixtureId)
    .maybeSingle();

  if (fixErr || !fixture) {
    return NextResponse.json(
      { error: "Partida não encontrada." },
      { status: 404 }
    );
  }

  const existingBroadcasts = (fixture.broadcasts ?? []) as Array<{
    id: string;
    status: EstadoTransmissao;
    platform: Plataforma | null;
    official_url: string | null;
    channel_name: string | null;
    region_code: string;
  }>;
  const primaryBroadcast = existingBroadcasts[0] ?? null;

  const records = buildManualCorrectionRecords({
    ...input,
    broadcastId: primaryBroadcast?.id ?? input.fixtureId,
  });

  // Deactivate prior active corrections for the same fields and insert audited records
  for (const rec of records) {
    await admin.supabase
      .from("manual_corrections")
      .update({ is_active: false })
      .eq("entity_type", rec.entityType)
      .eq("entity_id", rec.entityId)
      .eq("field_name", rec.fieldName)
      .eq("is_active", true);
  }

  const { error: insertErr } = await admin.supabase
    .from("manual_corrections")
    .insert(
      records.map((r) => ({
        entity_type: r.entityType,
        entity_id: r.entityId,
        field_name: r.fieldName,
        override_value: r.overrideValue,
        source: r.source,
        verified_at: r.verifiedAt,
        verified_by: r.verifiedBy,
        is_active: true,
      }))
    );

  if (insertErr) {
    return NextResponse.json(
      { error: insertErr.message },
      { status: 500 }
    );
  }

  // Update effective fixture fields if corrected
  const kickoffRec = records.find((r) => r.fieldName === "kickoff_at");
  const statusRec = records.find((r) => r.fieldName === "status");
  const nextEffectiveKickoff =
    kickoffRec?.overrideValue ?? (fixture.effective_kickoff_at as string);
  const nextEffectiveStatus =
    (statusRec?.overrideValue as SituacaoPartida | undefined) ??
    (fixture.effective_status as SituacaoPartida);

  if (kickoffRec || statusRec) {
    const { error: fixUpdateErr } = await admin.supabase
      .from("fixtures")
      .update({
        effective_kickoff_at: nextEffectiveKickoff,
        effective_status: nextEffectiveStatus,
        needs_review: false,
        updated_at: new Date().toISOString(),
      })
      .eq("id", fixture.id);

    if (fixUpdateErr) {
      return NextResponse.json(
        { error: fixUpdateErr.message },
        { status: 500 }
      );
    }

    const fixtureChanges = detectFixtureChanges({
      previousEffectiveKickoffAt: fixture.effective_kickoff_at as string,
      previousEffectiveStatus: fixture.effective_status as SituacaoPartida,
      nextEffectiveKickoffAt: nextEffectiveKickoff,
      nextEffectiveStatus: nextEffectiveStatus,
    });

    if (fixtureChanges.length > 0) {
      const { error: evErr } = await admin.supabase
        .from("fixture_change_events")
        .upsert(
          fixtureChanges.map((ev) => ({
            fixture_id: fixture.id,
            event_type: ev.eventType,
            event_fingerprint: ev.eventFingerprint,
            payload: ev.payload,
          })),
          { onConflict: "fixture_id,event_type,event_fingerprint" }
        );
      if (evErr) {
        return NextResponse.json({ error: evErr.message }, { status: 500 });
      }
    }
  }

  // Update or insert broadcast if broadcast fields were corrected
  const hasBroadcastChange = records.some((r) => r.entityType === "broadcast");
  if (hasBroadcastChange) {
    const nextStatus =
      input.broadcastStatus ?? primaryBroadcast?.status ?? "unconfirmed";
    const nextPlatform =
      input.platform !== undefined
        ? input.platform
        : (primaryBroadcast?.platform ?? null);
    const nextChannel =
      input.channelName !== undefined
        ? input.channelName?.trim() || null
        : (primaryBroadcast?.channel_name ?? null);
    const nextUrl =
      input.officialUrl !== undefined
        ? input.officialUrl?.trim() || null
        : (primaryBroadcast?.official_url ?? null);
    const nextRegion =
      input.regionCode?.trim().toUpperCase() ||
      primaryBroadcast?.region_code ||
      "BR";

    const broadcastOp = primaryBroadcast
      ? admin.supabase
          .from("broadcasts")
          .update({
            status: nextStatus,
            platform: nextPlatform,
            channel_name: nextChannel,
            official_url: nextUrl,
            region_code: nextRegion,
            is_manual_override: true,
            verified_at: input.verifiedAt,
            updated_at: new Date().toISOString(),
          })
          .eq("id", primaryBroadcast.id)
      : admin.supabase.from("broadcasts").insert({
          fixture_id: fixture.id,
          status: nextStatus,
          platform: nextPlatform,
          channel_name: nextChannel,
          official_url: nextUrl,
          region_code: nextRegion,
          is_manual_override: true,
          verified_at: input.verifiedAt,
        });

    const { error: bcErr } = await broadcastOp;
    if (bcErr) {
      return NextResponse.json({ error: bcErr.message }, { status: 500 });
    }

    const bcEvent = detectBroadcastChangeEvent({
      previousStatus: primaryBroadcast?.status ?? null,
      previousPlatform: primaryBroadcast?.platform ?? null,
      previousUrl: primaryBroadcast?.official_url ?? null,
      nextStatus,
      nextPlatform,
      nextUrl,
    });

    if (bcEvent) {
      const { error: bcEvErr } = await admin.supabase
        .from("fixture_change_events")
        .upsert(
          {
            fixture_id: fixture.id,
            event_type: bcEvent.eventType,
            event_fingerprint: bcEvent.eventFingerprint,
            payload: bcEvent.payload,
          },
          { onConflict: "fixture_id,event_type,event_fingerprint" }
        );
      if (bcEvErr) {
        return NextResponse.json({ error: bcEvErr.message }, { status: 500 });
      }
    }
  }

  const compSlug =
    (fixture.competition as unknown as { slug?: string } | null)?.slug ?? null;
  invalidateScheduleCaches({
    competitionSlug: compSlug,
    matchSlug: fixture.slug as string,
  });

  await recordServerAnalyticsEvent({
    eventName: "manual_correction_applied",
    fixtureId: fixture.id as string,
    properties: {
      correctionsCount: records.length,
      source: input.source,
    },
  });

  return NextResponse.json({ ok: true, correctionsSaved: records.length });
}
