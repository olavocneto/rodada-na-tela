import type { Competicao } from "./types";

export interface CompetitionEditorialProfile {
  overview: string;
  formatSummary?: string;
}

const COUNTRY_PT_BR: Record<string, string> = {
  Brazil: "Brasil",
  "South America": "América do Sul",
  Europe: "Europa",
  England: "Inglaterra",
  Spain: "Espanha",
  Italy: "Itália",
  Germany: "Alemanha",
  France: "França",
  Portugal: "Portugal",
  Argentina: "Argentina",
  World: "Internacional",
};

const COMPETITION_PROFILES: Record<string, CompetitionEditorialProfile> = {
  "brasileirao-serie-a": {
    overview:
      "Principal divisão do futebol profissional brasileiro, reunindo 20 clubes em turno e returno. As transmissões no Brasil são divididas entre TV aberta, TV por assinatura, pay-per-view e streaming conforme os direitos de cada mandante.",
    formatSummary: "Pontos corridos em 38 rodadas (turno e returno).",
  },
  "brasileirao-serie-b": {
    overview:
      "Segunda divisão do Campeonato Brasileiro, disputada por 20 clubes em busca do acesso à Série A. Confira abaixo os horários em Brasília e os canais confirmados para acompanhar as próximas rodadas.",
    formatSummary: "Pontos corridos em 38 rodadas (turno e returno).",
  },
  "copa-do-brasil": {
    overview:
      "Torneio eliminatório nacional organizado pela CBF, reunindo clubes de diferentes divisões e estados do país em confrontos decisivos de mata-mata.",
    formatSummary: "Sistema eliminatório (mata-mata) com jogos únicos e ida e volta conforme a fase.",
  },
  libertadores: {
    overview:
      "Principal competição de clubes da América do Sul, organizada pela CONMEBOL. As partidas contam com exibição no Brasil distribuída entre TV aberta, TV fechada e plataformas de streaming detentoras dos direitos.",
    formatSummary: "Fases preliminares, fase de grupos e mata-mata até a final.",
  },
  "copa-sul-americana": {
    overview:
      "Competição continental organizada pela CONMEBOL que reúne clubes sul-americanos em fase de grupos e confrontos eliminatórios.",
    formatSummary: "Fase de grupos seguida de playoffs e mata-mata.",
  },
  "uefa-champions-league": {
    overview:
      "Principal torneio europeu de clubes, reunindo equipes das principais ligas da UEFA em partidas transmitidas no Brasil em horário da tarde (horário de Brasília).",
    formatSummary: "Fase de liga seguida de playoffs e mata-mata.",
  },
  "premier-league": {
    overview:
      "Primeira divisão do futebol inglês, acompanhada no Brasil com cobertura em TV por assinatura e streaming. Veja os confrontos dos próximos dias e os canais confirmados.",
    formatSummary: "Pontos corridos em 38 rodadas.",
  },
  "la-liga": {
    overview:
      "Primeira divisão do campeonato espanhol, com jogos realizados principalmente aos fins de semana e transmitidos no Brasil por canais esportivos e streaming.",
    formatSummary: "Pontos corridos em 38 rodadas.",
  },
  "serie-a-italia": {
    overview:
      "Primeira divisão do futebol italiano, com programação semanal exibida no Brasil em horário de Brasília.",
    formatSummary: "Pontos corridos em 38 rodadas.",
  },
  bundesliga: {
    overview:
      "Primeira divisão do campeonato alemão, com partidas exibidas no Brasil entre plataformas gratuitas no YouTube e canais esportivos conforme a rodada.",
    formatSummary: "Pontos corridos em 34 rodadas.",
  },
  "campeonato-paulista": {
    overview:
      "Principal campeonato estadual de São Paulo, com ampla cobertura no Brasil em TV aberta, YouTube oficial, TV fechada e streaming.",
    formatSummary: "Fase classificatória seguida de quartas de final, semifinal e final.",
  },
};

export function translateCountryToPtBr(country: string): string {
  return COUNTRY_PT_BR[country] ?? country;
}

export function getCompetitionProfile(
  competition: Competicao
): CompetitionEditorialProfile {
  const known = COMPETITION_PROFILES[competition.slug];
  if (known) return known;

  const countryLabel = translateCountryToPtBr(competition.country);
  return {
    overview: `Acompanhe a programação atualizada de ${competition.name} (${countryLabel}) em horário de Brasília, com os confrontos confirmados e os canais oficiais de transmissão no Brasil.`,
  };
}
