export type Plataforma =
  | "youtube"
  | "disney_plus"
  | "tv_aberta"
  | "tv_fechada"
  | "ppv"
  | "streaming_pago";

export type FonteTransmissao = "manual" | "ai_grounded";

export type ConfiancaTransmissao = "high" | "medium" | "low";

export interface GroundingSource {
  title: string;
  url: string;
}

export type EstadoTransmissao =
  | "confirmed"
  | "unconfirmed"
  | "not_on_supported_platforms";

export type SituacaoPartida =
  | "scheduled"
  | "live"
  | "finished"
  | "postponed"
  | "cancelled";

export interface Competicao {
  id: string;
  slug: string;
  name: string;
  shortName: string;
  country: string;
  defaultPlatform: Plataforma | null;
  defaultChannelName: string | null;
}

export interface Clube {
  id: string;
  slug: string;
  name: string;
  shortName: string;
}

export interface Transmissao {
  id: string;
  status: EstadoTransmissao;
  platform: Plataforma | null;
  channelName: string | null;
  officialUrl?: string | null;
  regionCode: string;
  isManualOverride: boolean;
  verifiedAt: string | null;
  sourceType?: FonteTransmissao | null;
  confidence?: ConfiancaTransmissao | null;
  sourceUrls?: GroundingSource[] | null;
  lastCheckedAt?: string | null;
}

export interface Partida {
  id: string;
  apiFootballFixtureId: number | null;
  slug: string;
  competition: Competicao;
  homeTeam: Clube;
  awayTeam: Clube;
  roundName: string | null;
  venueName: string | null;
  syncedKickoffAt: string;
  syncedStatus: SituacaoPartida;
  effectiveKickoffAt: string;
  effectiveStatus: SituacaoPartida;
  homeScore: number | null;
  awayScore: number | null;
  needsReview: boolean;
  lastSyncedAt: string | null;
  broadcasts: Transmissao[];
}

export interface CorrecaoManual {
  entityType: "fixture" | "broadcast";
  entityId: string;
  fieldName:
    | "kickoff_at"
    | "status"
    | "platform"
    | "channel_name"
    | "official_url"
    | "region_code"
    | "broadcast_status";
  overrideValue: string;
  source: string;
  verifiedAt: string;
  verifiedBy: string;
  isActive: boolean;
}

export interface SlotTimeline {
  timeLabel: string;
  kickoffAt: string;
  minutesSincePreviousSlot: number | null;
  matches: Partida[];
}

export interface AgendaDoDia {
  dateKeyBrt: string;
  dateLabelPtBr: string;
  generatedAtIso: string;
  matches: Partida[];
  hasError?: boolean;
  dataSource?: "supabase" | "seed" | "error";
}
