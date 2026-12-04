import { brasiliaLocalToUtcIso } from "../domain/schedule";
import type {
  CorrecaoManual,
  EstadoTransmissao,
  Plataforma,
  SituacaoPartida,
} from "../domain/types";

export interface ManualCorrectionInput {
  fixtureId: string;
  broadcastId?: string;
  source: string;
  verifiedAt: string;
  verifiedBy: string;
  kickoffDateBrt?: string;
  kickoffTimeBrt?: string;
  status?: SituacaoPartida;
  broadcastStatus?: EstadoTransmissao;
  platform?: Plataforma | null;
  channelName?: string | null;
  officialUrl?: string | null;
  regionCode?: string;
}

export function validateManualCorrectionInput(
  input: ManualCorrectionInput
): { ok: true } | { ok: false; error: string } {
  if (!input.fixtureId.trim()) {
    return { ok: false, error: "Partida inválida." };
  }
  if (!input.source.trim()) {
    return {
      ok: false,
      error: "Informe a fonte da verificação (obrigatório).",
    };
  }
  if (!input.verifiedBy.trim()) {
    return { ok: false, error: "Responsável pela verificação ausente." };
  }
  if (!input.verifiedAt || Number.isNaN(new Date(input.verifiedAt).getTime())) {
    return { ok: false, error: "Data de verificação inválida." };
  }

  const hasKickoff = Boolean(input.kickoffDateBrt && input.kickoffTimeBrt);
  const hasAnyField =
    hasKickoff ||
    Boolean(input.status) ||
    Boolean(input.broadcastStatus) ||
    input.platform !== undefined ||
    input.channelName !== undefined ||
    input.officialUrl !== undefined ||
    Boolean(input.regionCode);

  if (!hasAnyField) {
    return {
      ok: false,
      error: "Informe ao menos um campo para corrigir.",
    };
  }

  if (input.officialUrl && input.officialUrl.trim()) {
    try {
      const parsed = new URL(input.officialUrl.trim());
      if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
        return { ok: false, error: "URL oficial deve usar http ou https." };
      }
    } catch {
      return { ok: false, error: "URL oficial inválida." };
    }
  }

  return { ok: true };
}

export function buildManualCorrectionRecords(
  input: ManualCorrectionInput
): CorrecaoManual[] {
  const records: CorrecaoManual[] = [];
  const source = input.source.trim();
  const verifiedAt = new Date(input.verifiedAt).toISOString();
  const verifiedBy = input.verifiedBy;
  const broadcastTargetId = input.broadcastId || input.fixtureId;

  function pushRecord(
    entityType: "fixture" | "broadcast",
    entityId: string,
    fieldName: CorrecaoManual["fieldName"],
    overrideValue: string
  ) {
    records.push({
      entityType,
      entityId,
      fieldName,
      overrideValue,
      source,
      verifiedAt,
      verifiedBy,
      isActive: true,
    });
  }

  if (input.kickoffDateBrt && input.kickoffTimeBrt) {
    pushRecord(
      "fixture",
      input.fixtureId,
      "kickoff_at",
      brasiliaLocalToUtcIso(input.kickoffDateBrt, input.kickoffTimeBrt)
    );
  }
  if (input.status) {
    pushRecord("fixture", input.fixtureId, "status", input.status);
  }
  if (input.broadcastStatus) {
    pushRecord(
      "broadcast",
      broadcastTargetId,
      "broadcast_status",
      input.broadcastStatus
    );
  }
  if (input.platform) {
    pushRecord("broadcast", broadcastTargetId, "platform", input.platform);
  }
  if (input.channelName && input.channelName.trim()) {
    pushRecord(
      "broadcast",
      broadcastTargetId,
      "channel_name",
      input.channelName.trim()
    );
  }
  if (input.officialUrl && input.officialUrl.trim()) {
    pushRecord(
      "broadcast",
      broadcastTargetId,
      "official_url",
      input.officialUrl.trim()
    );
  }
  if (input.regionCode && input.regionCode.trim()) {
    pushRecord(
      "broadcast",
      broadcastTargetId,
      "region_code",
      input.regionCode.trim().toUpperCase()
    );
  }

  return records;
}

export function resolveNeedsReviewAction(
  action: "accept_api" | "keep_override",
  fixture: {
    syncedKickoffAt: string;
    syncedStatus: SituacaoPartida;
    effectiveKickoffAt: string;
    effectiveStatus: SituacaoPartida;
  }
) {
  if (action === "accept_api") {
    return {
      deactivateOverrides: true,
      effectiveKickoffAt: fixture.syncedKickoffAt,
      effectiveStatus: fixture.syncedStatus,
      needsReview: false,
    };
  }

  return {
    deactivateOverrides: false,
    effectiveKickoffAt: fixture.effectiveKickoffAt,
    effectiveStatus: fixture.effectiveStatus,
    needsReview: false,
  };
}

export function detectBroadcastChangeEvent(params: {
  previousStatus: EstadoTransmissao | null;
  previousPlatform: Plataforma | null;
  previousUrl: string | null;
  nextStatus: EstadoTransmissao;
  nextPlatform: Plataforma | null;
  nextUrl: string | null;
}) {
  const changed =
    params.previousStatus !== params.nextStatus ||
    params.previousPlatform !== params.nextPlatform ||
    params.previousUrl !== params.nextUrl;

  if (!changed) return null;

  return {
    eventType: "broadcast_changed" as const,
    eventFingerprint: `broadcast:${params.nextStatus}:${params.nextPlatform ?? "none"}:${params.nextUrl ?? "none"}`,
    payload: {
      previousStatus: params.previousStatus ?? "none",
      nextStatus: params.nextStatus,
      nextPlatform: params.nextPlatform ?? "none",
    },
  };
}
