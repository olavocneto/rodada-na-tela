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

  if (input.kickoffDateBrt && input.kickoffTimeBrt) {
    records.push({
      entityType: "fixture",
      entityId: input.fixtureId,
      fieldName: "kickoff_at",
      overrideValue: brasiliaLocalToUtcIso(
        input.kickoffDateBrt,
        input.kickoffTimeBrt
      ),
      source,
      verifiedAt,
      verifiedBy,
      isActive: true,
    });
  }

  if (input.status) {
    records.push({
      entityType: "fixture",
      entityId: input.fixtureId,
      fieldName: "status",
      overrideValue: input.status,
      source,
      verifiedAt,
      verifiedBy,
      isActive: true,
    });
  }

  const broadcastTargetId = input.broadcastId || input.fixtureId;

  if (input.broadcastStatus) {
    records.push({
      entityType: "broadcast",
      entityId: broadcastTargetId,
      fieldName: "broadcast_status",
      overrideValue: input.broadcastStatus,
      source,
      verifiedAt,
      verifiedBy,
      isActive: true,
    });
  }

  if (input.platform) {
    records.push({
      entityType: "broadcast",
      entityId: broadcastTargetId,
      fieldName: "platform",
      overrideValue: input.platform,
      source,
      verifiedAt,
      verifiedBy,
      isActive: true,
    });
  }

  if (input.channelName && input.channelName.trim()) {
    records.push({
      entityType: "broadcast",
      entityId: broadcastTargetId,
      fieldName: "channel_name",
      overrideValue: input.channelName.trim(),
      source,
      verifiedAt,
      verifiedBy,
      isActive: true,
    });
  }

  if (input.officialUrl && input.officialUrl.trim()) {
    records.push({
      entityType: "broadcast",
      entityId: broadcastTargetId,
      fieldName: "official_url",
      overrideValue: input.officialUrl.trim(),
      source,
      verifiedAt,
      verifiedBy,
      isActive: true,
    });
  }

  if (input.regionCode && input.regionCode.trim()) {
    records.push({
      entityType: "broadcast",
      entityId: broadcastTargetId,
      fieldName: "region_code",
      overrideValue: input.regionCode.trim().toUpperCase(),
      source,
      verifiedAt,
      verifiedBy,
      isActive: true,
    });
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
