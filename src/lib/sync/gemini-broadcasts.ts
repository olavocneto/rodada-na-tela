import { GoogleGenAI } from "@google/genai";
import type {
  ConfiancaTransmissao,
  GroundingSource,
  Plataforma,
} from "../domain/types";

export interface GeminiBatchFixture {
  fixtureId: string;
  homeTeamName: string;
  awayTeamName: string;
  competitionName: string;
  kickoffAtUtc: string;
  kickoffDateBrt: string;
  kickoffTimeBrt: string;
}

export interface GeminiBroadcastChannel {
  platform: Plataforma;
  channelName: string;
}

export interface GeminiFixtureBroadcastResult {
  fixtureId: string;
  outcome: "confirmed" | "no_brazil_broadcast" | "unconfirmed";
  confidence: ConfiancaTransmissao;
  channels: GeminiBroadcastChannel[];
  sourceUrls: GroundingSource[];
}

export interface GeminiRawSnapshot {
  model: string;
  fixtureIds: string[];
  requestPayload: {
    model: string;
    prompt: string;
    batch: GeminiBatchFixture[];
    config: {
      tools: Array<{ googleSearch: Record<string, never> }>;
      responseMimeType: string;
      temperature: number;
    };
  };
  responsePayload: {
    text: string | null;
    candidates: unknown;
  } | null;
  errorMessage?: string;
}

export interface GeminiClientLike {
  models: {
    generateContent: (params: {
      model: string;
      contents: string;
      config?: {
        tools?: Array<{ googleSearch: Record<string, never> }>;
        responseMimeType?: string;
        temperature?: number;
      };
    }) => Promise<{
      text?: string | null;
      candidates?: Array<{
        groundingMetadata?: {
          groundingChunks?: Array<{
            web?: {
              uri?: string | null;
              title?: string | null;
            } | null;
          }> | null;
        } | null;
      }> | null;
    }>;
  };
}

const VALID_PLATFORMS = new Set<Plataforma>([
  "youtube",
  "disney_plus",
  "tv_aberta",
  "tv_fechada",
  "ppv",
  "streaming_pago",
]);

const VALID_OUTCOMES = new Set<GeminiFixtureBroadcastResult["outcome"]>([
  "confirmed",
  "no_brazil_broadcast",
  "unconfirmed",
]);

const VALID_CONFIDENCES = new Set<ConfiancaTransmissao>([
  "high",
  "medium",
  "low",
]);

function buildPrompt(batch: GeminiBatchFixture[]): string {
  const lines = batch.map(
    (f) =>
      `- fixtureId: "${f.fixtureId}" | ${f.homeTeamName} x ${f.awayTeamName} | ${f.competitionName} | ${f.kickoffDateBrt} às ${f.kickoffTimeBrt} (BRT)`
  );

  return [
    "Você é um pesquisador de programação esportiva no Brasil.",
    "Use a busca do Google para descobrir em QUAIS CANAIS E STREAMINGS OFICIAIS NO BRASIL cada partida abaixo será transmitida ao vivo.",
    "",
    "Partidas:",
    ...lines,
    "",
    "Regras estritas:",
    '1. Retorne APENAS JSON válido no formato: { "matches": [ { "fixtureId": "...", "outcome": "confirmed" | "no_brazil_broadcast" | "unconfirmed", "confidence": "high" | "medium" | "low", "channels": [ { "platform": "...", "channelName": "..." } ] } ] }',
    "2. Valores permitidos para platform:",
    '   - "youtube": transmissões gratuitas no YouTube (ex: CazéTV, Canal GOAT, Desimpedidos, canais estaduais)',
    '   - "disney_plus": Disney+ (incluindo jogos do plano padrão/premium)',
    '   - "tv_aberta": Globo, Record, SBT, Band, RedeTV, Cultura',
    '   - "tv_fechada": SporTV, ESPN, TNT, Space, BandSports, Nosso Futebol',
    '   - "ppv": Premiere',
    '   - "streaming_pago": Prime Video, Max, Paramount+, Globoplay, Star+, Claro TV+',
    '3. Use "confirmed" apenas quando houver confirmação oficial ou de portal confiável (ge.globo, UOL, Lance, ESPN, Trivela, Olhar Digital, etc.).',
    '4. Use "no_brazil_broadcast" apenas quando fontes confiáveis confirmarem que NÃO haverá transmissão oficial no Brasil.',
    '5. Use "unconfirmed" quando ainda não houver confirmação clara ou a grade ainda não tiver sido divulgada.',
    '6. Use confidence "high" quando as fontes forem explícitas e concordantes; "medium" quando houver ambiguidade ou fonte secundária; "low" quando não houver confirmação.',
    "7. Não invente canais e não inclua links/URLs no JSON. Mantenha exatamente o fixtureId informado.",
  ].join("\n");
}

function extractGroundingSources(
  response: Awaited<ReturnType<GeminiClientLike["models"]["generateContent"]>>
): GroundingSource[] {
  const chunks =
    response.candidates?.[0]?.groundingMetadata?.groundingChunks ?? [];
  const seen = new Set<string>();
  const sources: GroundingSource[] = [];

  for (const chunk of chunks) {
    const uri = chunk.web?.uri?.trim();
    if (!uri || seen.has(uri)) continue;
    seen.add(uri);
    sources.push({
      url: uri,
      title: chunk.web?.title?.trim() || uri,
    });
  }

  return sources;
}

function stripJsonCodeFences(raw: string): string {
  const trimmed = raw.trim();
  const match = trimmed.match(/^```(?:json)?\s*([\s\S]*?)\s*```$/i);
  return match ? match[1].trim() : trimmed;
}

function parseRawMatchesJson(text: string): Array<{
  fixtureId?: unknown;
  outcome?: unknown;
  confidence?: unknown;
  channels?: unknown;
}> {
  const cleaned = stripJsonCodeFences(text);
  const parsed = JSON.parse(cleaned) as { matches?: unknown } | unknown[];
  if (Array.isArray(parsed)) {
    return parsed as Array<{
      fixtureId?: unknown;
      outcome?: unknown;
      confidence?: unknown;
      channels?: unknown;
    }>;
  }
  if (parsed && typeof parsed === "object" && Array.isArray(parsed.matches)) {
    return parsed.matches;
  }
  return [];
}

/**
 * Searches official Brazilian broadcast channels for a batch of fixtures using
 * Gemini Grounding with Google Search.
 */
export async function searchBroadcastsWithGemini(
  batch: GeminiBatchFixture[],
  options?: {
    client?: GeminiClientLike;
    apiKey?: string;
    model?: string;
    onSnapshot?: (snapshot: GeminiRawSnapshot) => Promise<void> | void;
  }
): Promise<GeminiFixtureBroadcastResult[]> {
  if (batch.length === 0) return [];

  const apiKey = options?.apiKey ?? process.env.GEMINI_API_KEY;
  if (!options?.client && !apiKey) {
    throw new Error("GEMINI_API_KEY não configurada no servidor.");
  }

  const client: GeminiClientLike =
    options?.client ??
    (new GoogleGenAI({ apiKey }) as unknown as GeminiClientLike);

  const model =
    options?.model ?? process.env.GEMINI_MODEL ?? "gemini-2.5-flash";
  const prompt = buildPrompt(batch);
  const config = {
    tools: [{ googleSearch: {} }],
    responseMimeType: "application/json",
    temperature: 0.1,
  };
  const requestPayload = { model, prompt, batch, config };
  const fixtureIds = batch.map((b) => b.fixtureId);

  let response: Awaited<ReturnType<GeminiClientLike["models"]["generateContent"]>>;
  try {
    response = await client.models.generateContent({
      model,
      contents: prompt,
      config,
    });
  } catch (err) {
    if (options?.onSnapshot) {
      await options.onSnapshot({
        model,
        fixtureIds,
        requestPayload,
        responsePayload: null,
        errorMessage: err instanceof Error ? err.message : String(err),
      });
    }
    throw err;
  }

  const rawText = response.text ?? "";
  let rawItems: ReturnType<typeof parseRawMatchesJson>;
  try {
    rawItems = rawText ? parseRawMatchesJson(rawText) : [];
  } catch (parseErr) {
    if (options?.onSnapshot) {
      await options.onSnapshot({
        model,
        fixtureIds,
        requestPayload,
        responsePayload: {
          text: response.text ?? null,
          candidates: response.candidates ?? null,
        },
        errorMessage:
          parseErr instanceof Error ? parseErr.message : String(parseErr),
      });
    }
    throw parseErr;
  }

  if (options?.onSnapshot) {
    await options.onSnapshot({
      model,
      fixtureIds,
      requestPayload,
      responsePayload: {
        text: response.text ?? null,
        candidates: response.candidates ?? null,
      },
    });
  }

  const sourceUrls = extractGroundingSources(response);

  const validIds = new Set(batch.map((b) => b.fixtureId));
  const byId = new Map<string, GeminiFixtureBroadcastResult>();

  for (const item of rawItems) {
    const fixtureId =
      typeof item.fixtureId === "string" ? item.fixtureId.trim() : "";
    if (!fixtureId || !validIds.has(fixtureId) || byId.has(fixtureId)) {
      continue;
    }

    const rawOutcome =
      typeof item.outcome === "string" &&
      VALID_OUTCOMES.has(item.outcome as GeminiFixtureBroadcastResult["outcome"])
        ? (item.outcome as GeminiFixtureBroadcastResult["outcome"])
        : "unconfirmed";

    let confidence: ConfiancaTransmissao =
      typeof item.confidence === "string" &&
      VALID_CONFIDENCES.has(item.confidence as ConfiancaTransmissao)
        ? (item.confidence as ConfiancaTransmissao)
        : "low";

    const channels: GeminiBroadcastChannel[] = [];
    const seenChannelKeys = new Set<string>();
    if (Array.isArray(item.channels)) {
      for (const ch of item.channels) {
        if (!ch || typeof ch !== "object") continue;
        const c = ch as { platform?: unknown; channelName?: unknown };
        const platform =
          typeof c.platform === "string" &&
          VALID_PLATFORMS.has(c.platform as Plataforma)
            ? (c.platform as Plataforma)
            : null;
        const channelName =
          typeof c.channelName === "string" ? c.channelName.trim() : "";

        if (!platform || !channelName) continue;
        const key = `${platform}::${channelName.toLowerCase()}`;
        if (seenChannelKeys.has(key)) continue;
        seenChannelKeys.add(key);
        channels.push({ platform, channelName });
      }
    }

    let outcome = rawOutcome;
    if (outcome === "confirmed" && channels.length === 0) {
      outcome = "unconfirmed";
      confidence = "low";
    }

    // Downgrade high confidence to medium when Google Search returned no grounding sources
    if (sourceUrls.length === 0 && confidence === "high") {
      confidence = "medium";
    }

    byId.set(fixtureId, {
      fixtureId,
      outcome,
      confidence,
      channels: outcome === "confirmed" ? channels : [],
      sourceUrls,
    });
  }

  return batch.map(
    (f) =>
      byId.get(f.fixtureId) ?? {
        fixtureId: f.fixtureId,
        outcome: "unconfirmed",
        confidence: "low",
        channels: [],
        sourceUrls,
      }
  );
}
