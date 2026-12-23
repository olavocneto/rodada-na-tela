import { isMatchVisibleOnPublicSchedule } from "./schedule";
import type { Partida, Transmissao } from "./types";

export type ChannelId =
  | "youtube"
  | "disney-plus"
  | "cazetv"
  | "globo"
  | "sportv"
  | "premiere"
  | "prime-video"
  | "espn";

export interface ChannelDefinition {
  id: ChannelId;
  path: string;
  name: string;
  title: string;
  description: string;
  h1: string;
  subtitle: string;
  isFree: boolean;
  platformLabel: string;
  about: string;
  howToWatch: string;
  availabilityNote: string;
  officialUrl: string | null;
  matchBroadcast: (broadcast: Transmissao) => boolean;
}

function normalizeChannelText(value: string | null | undefined): string {
  if (!value) return "";
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
}

export const CHANNELS: readonly ChannelDefinition[] = [
  {
    id: "cazetv",
    path: "/jogos-na-cazetv",
    name: "CazéTV",
    title: "Jogos na CazéTV Hoje e na Semana: Agenda Oficial Gratuita",
    description:
      "Confira os próximos jogos com transmissão ao vivo e gratuita na CazéTV (YouTube e streaming) em horário de Brasília.",
    h1: "Jogos na CazéTV",
    subtitle:
      "Partidas com transmissão oficial confirmada e gratuita na CazéTV no Brasil.",
    isFree: true,
    platformLabel: "YouTube aberto e streaming (gratuito)",
    about:
      "A CazéTV é um canal esportivo digital brasileiro com transmissões ao vivo de competições nacionais e internacionais, exibidas gratuitamente pela internet.",
    howToWatch:
      "Acesse o canal oficial da CazéTV no YouTube ou plataformas parceiras compatíveis com transmissão gratuita no Brasil.",
    availabilityNote:
      "Disponível gratuitamente para o Brasil nas partidas com direitos confirmados para o canal.",
    officialUrl: "https://www.youtube.com/@CazeTV",
    matchBroadcast: (b) => {
      const text = normalizeChannelText(b.channelName);
      return text.includes("cazetv") || text.includes("caze tv");
    },
  },
  {
    id: "globo",
    path: "/jogos-na-globo",
    name: "Globo",
    title: "Jogos na Globo Hoje e na Semana: Futebol na TV Aberta",
    description:
      "Veja quais partidas vão passar ao vivo na TV Globo hoje e nos próximos dias em horário de Brasília.",
    h1: "Jogos na Globo",
    subtitle:
      "Partidas com transmissão oficial confirmada na TV Globo (TV aberta gratuita).",
    isFree: true,
    platformLabel: "TV Aberta (gratuito)",
    about:
      "A TV Globo transmite partidas selecionadas de futebol em sinal aberto para o Brasil, com foco em jogos de destaque das competições nacionais e continentais.",
    howToWatch:
      "Sintonize o canal aberto da TV Globo na sua região ou acompanhe o sinal ao vivo da emissora aberta pelo Globoplay quando disponível.",
    availabilityNote:
      "Sinal gratuito na TV aberta. A exibição de determinadas partidas pode variar conforme a praça regional.",
    officialUrl: "https://globoplay.globo.com/",
    matchBroadcast: (b) => {
      const text = normalizeChannelText(b.channelName);
      if (text.includes("globoplay")) {
        return /\btv globo\b/.test(text) || /\bglobo\b(?!play)/.test(text);
      }
      return /\bglobo\b/.test(text);
    },
  },
  {
    id: "sportv",
    path: "/jogos-no-sportv",
    name: "SporTV",
    title: "Jogos no SporTV Hoje e na Semana: Programação Oficial",
    description:
      "Agenda completa de jogos ao vivo no SporTV, SporTV 2 e SporTV 3 em horário de Brasília.",
    h1: "Jogos no SporTV",
    subtitle:
      "Partidas com transmissão oficial confirmada nos canais SporTV (TV fechada).",
    isFree: false,
    platformLabel: "TV Fechada (requer assinatura)",
    about:
      "Os canais SporTV (SporTV, SporTV 2 e SporTV 3) concentram transmissões ao vivo de futebol nacional e internacional na TV por assinatura brasileira.",
    howToWatch:
      "Disponível para assinantes de operadoras de TV por assinatura ou pacotes digitais que incluam os canais SporTV.",
    availabilityNote:
      "Requer assinatura ativa de TV fechada ou plano compatível no Globoplay + Canais.",
    officialUrl: "https://ge.globo.com/",
    matchBroadcast: (b) => normalizeChannelText(b.channelName).includes("sportv"),
  },
  {
    id: "premiere",
    path: "/jogos-no-premiere",
    name: "Premiere",
    title: "Jogos no Premiere Hoje e na Semana: Agenda Pay-Per-View",
    description:
      "Saiba quais jogos do Brasileirão, Copa do Brasil e estaduais passam no Premiere hoje e na semana.",
    h1: "Jogos no Premiere",
    subtitle:
      "Partidas com transmissão oficial confirmada no Premiere (pay-per-view).",
    isFree: false,
    platformLabel: "Pay-per-view (requer assinatura)",
    about:
      "O Premiere é o serviço brasileiro de pay-per-view dedicado ao futebol nacional, exibindo partidas das séries do Brasileirão e competições estaduais e nacionais.",
    howToWatch:
      "Assista pelo aplicativo ou site oficial do Premiere, pelo Globoplay ou pelos canais Premiere na sua operadora de TV por assinatura.",
    availabilityNote:
      "Requer assinatura do pacote Premiere. A disponibilidade de jogos específicos depende dos direitos de transmissão da rodada.",
    officialUrl: "https://premiere.globo.com/",
    matchBroadcast: (b) => {
      const text = normalizeChannelText(b.channelName);
      if (text.includes("premiere")) return true;
      return b.platform === "ppv" && !text;
    },
  },
  {
    id: "prime-video",
    path: "/jogos-no-prime-video",
    name: "Prime Video",
    title: "Jogos no Prime Video Hoje e na Semana: Agenda Oficial",
    description:
      "Confira as partidas transmitidas ao vivo no Amazon Prime Video no Brasil em horário de Brasília.",
    h1: "Jogos no Prime Video",
    subtitle:
      "Partidas com transmissão oficial confirmada no Amazon Prime Video (requer assinatura).",
    isFree: false,
    platformLabel: "Streaming pago (requer assinatura)",
    about:
      "O Amazon Prime Video exibe partidas selecionadas de futebol ao vivo no Brasil em seu catálogo de transmissões esportivas por streaming.",
    howToWatch:
      "Entre no aplicativo ou site oficial do Prime Video com uma conta assinante e acesse a seção de esportes ao vivo.",
    availabilityNote:
      "Requer assinatura ativa do Amazon Prime no Brasil.",
    officialUrl: "https://www.primevideo.com/",
    matchBroadcast: (b) => {
      const text = normalizeChannelText(b.channelName);
      return text.includes("prime video") || text.includes("amazon prime");
    },
  },
  {
    id: "espn",
    path: "/jogos-na-espn",
    name: "ESPN",
    title: "Jogos na ESPN Hoje e na Semana: Programação de Futebol",
    description:
      "Veja a agenda de jogos ao vivo na ESPN (TV fechada e Disney+) em horário de Brasília.",
    h1: "Jogos na ESPN",
    subtitle:
      "Partidas com transmissão oficial confirmada nos canais ESPN no Brasil.",
    isFree: false,
    platformLabel: "TV Fechada (requer assinatura)",
    about:
      "Os canais ESPN transmitem no Brasil partidas das principais ligas europeias, competições sul-americanas e copas internacionais.",
    howToWatch:
      "Disponível nos canais ESPN em operadoras de TV por assinatura e com integração no catálogo esportivo do Disney+.",
    availabilityNote:
      "Requer assinatura de TV fechada com canais ESPN ou plano compatível no streaming oficial.",
    officialUrl: "https://www.espn.com.br/",
    matchBroadcast: (b) => /\bespn\b/.test(normalizeChannelText(b.channelName)),
  },
  {
    id: "youtube",
    path: "/jogos-no-youtube",
    name: "YouTube",
    title: "Jogos no YouTube Hoje e na Semana: Transmissão Gratuita Oficial",
    description:
      "Veja as partidas com transmissão confirmada e gratuita no YouTube aberto no Brasil (CazéTV, Canal GOAT e canais oficiais).",
    h1: "Jogos no YouTube",
    subtitle:
      "Partidas com transmissão oficial confirmada e gratuita no YouTube aberto no Brasil.",
    isFree: true,
    platformLabel: "YouTube aberto (gratuito)",
    about:
      "Esta página reúne todas as partidas com transmissão gratuita confirmada em canais oficiais no YouTube para torcedores no Brasil.",
    howToWatch:
      "Acesse o link oficial da transmissão indicado em cada partida pelo navegador, aplicativo do YouTube no celular ou Smart TV.",
    availabilityNote:
      "Exibição gratuita em território brasileiro nos canais oficiais detentores dos direitos digitais.",
    officialUrl: "https://www.youtube.com/",
    matchBroadcast: (b) => b.platform === "youtube",
  },
  {
    id: "disney-plus",
    path: "/jogos-na-disney-plus",
    name: "Disney+",
    title: "Jogos na Disney+ Hoje e na Semana: Agenda Oficial no Brasil",
    description:
      "Confira as partidas com transmissão oficial confirmada na Disney+ (requer assinatura) em horário de Brasília.",
    h1: "Jogos na Disney+",
    subtitle:
      "Partidas com transmissão oficial confirmada na Disney+ (requer assinatura) para torcedores no Brasil.",
    isFree: false,
    platformLabel: "Streaming pago (requer assinatura)",
    about:
      "O Disney+ reúne no Brasil as transmissões esportivas da ESPN, incluindo jogos de competições sul-americanas e campeonatos europeus.",
    howToWatch:
      "Acesse o aplicativo ou site oficial do Disney+ com uma assinatura que inclua os canais esportivos ESPN.",
    availabilityNote:
      "Requer assinatura ativa do Disney+. A disponibilidade de determinados eventos pode variar conforme o plano contratado.",
    officialUrl: "https://www.disneyplus.com/",
    matchBroadcast: (b) =>
      b.platform === "disney_plus" ||
      normalizeChannelText(b.channelName).includes("disney"),
  },
] as const;

const CHANNEL_BY_ID = new Map<ChannelId, ChannelDefinition>(
  CHANNELS.map((c) => [c.id, c])
);

export function getChannelById(id: ChannelId): ChannelDefinition {
  const channel = CHANNEL_BY_ID.get(id);
  if (!channel) {
    throw new Error(`Unknown channel id: ${id}`);
  }
  return channel;
}

/**
 * Filters visible matches that have at least one confirmed broadcast matching the channel.
 */
export function filterMatchesByChannel(
  matches: Partida[],
  channelId: ChannelId
): Partida[] {
  const channel = getChannelById(channelId);
  return matches.filter(
    (match) =>
      isMatchVisibleOnPublicSchedule(match) &&
      match.broadcasts.some(
        (b) => b.status === "confirmed" && channel.matchBroadcast(b)
      )
  );
}

/**
 * Resolves the most specific internal channel page for a confirmed broadcast
 * (specific broadcaster first, falling back to YouTube / Disney+ platform pages).
 */
export function getChannelForBroadcast(
  broadcast: Transmissao
): ChannelDefinition | null {
  if (broadcast.status !== "confirmed") return null;
  for (const channel of CHANNELS) {
    if (channel.matchBroadcast(broadcast)) {
      return channel;
    }
  }
  return null;
}
