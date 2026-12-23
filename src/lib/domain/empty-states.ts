export type ScheduleEmptyContext =
  | "home"
  | "tomorrow"
  | "weekend"
  | "competition"
  | "channel";

export interface ScheduleEmptyState {
  kind:
    | "error"
    | "marathon_empty"
    | "filters_empty"
    | "all_finished"
    | "no_matches";
  title: string;
  description: string;
  showRetry?: boolean;
  showClearFilters?: boolean;
  showFinishedToggle?: boolean;
  relatedLinks: Array<{ href: string; label: string }>;
}

export function resolveScheduleEmptyState(params: {
  hasError: boolean;
  totalMatches: number;
  activeMatchesCount: number;
  finishedMatchesCount: number;
  hasActiveFilters: boolean;
  onlyMarathon: boolean;
  context: ScheduleEmptyContext;
}): ScheduleEmptyState | null {
  if (params.hasError) {
    return {
      kind: "error",
      title: "Não foi possível carregar a programação. Tente novamente.",
      description:
        "Estamos com instabilidade temporária ao consultar os dados atualizados das partidas.",
      showRetry: true,
      relatedLinks: [],
    };
  }

  if (params.onlyMarathon && params.activeMatchesCount === 0) {
    return {
      kind: "marathon_empty",
      title: "Você ainda não marcou nenhuma partida ativa nesta agenda.",
      description:
        "Marque partidas na lista geral para montar sua sequência de jogos.",
      showClearFilters: true,
      relatedLinks: [{ href: "/minha-maratona", label: "Abrir Minha Maratona" }],
    };
  }

  if (params.hasActiveFilters && params.activeMatchesCount === 0) {
    return {
      kind: "filters_empty",
      title: "Não encontramos partidas com os filtros selecionados.",
      description:
        "Tente remover um ou mais filtros para visualizar outras partidas da programação.",
      showClearFilters: true,
      relatedLinks: [],
    };
  }

  if (
    !params.hasActiveFilters &&
    params.totalMatches > 0 &&
    params.activeMatchesCount === 0
  ) {
    if (params.context === "home") {
      return {
        kind: "all_finished",
        title: "As partidas de hoje já terminaram.",
        description:
          "Você pode conferir a programação de amanhã ou rever as partidas encerradas de hoje.",
        showFinishedToggle: params.finishedMatchesCount > 0,
        relatedLinks: [
          { href: "/jogos-de-amanha", label: "Ver jogos de amanhã" },
          { href: "/jogos-do-fim-de-semana", label: "Ver fim de semana" },
        ],
      };
    }

    if (params.context === "competition") {
      return {
        kind: "all_finished",
        title: "Ainda não há partidas futuras disponíveis.",
        description:
          "As partidas recentes desta competição no período já foram encerradas.",
        showFinishedToggle: params.finishedMatchesCount > 0,
        relatedLinks: [{ href: "/", label: "Ver jogos de hoje" }],
      };
    }

    return {
      kind: "all_finished",
      title: "Todas as partidas desta agenda já foram encerradas.",
      description:
        "Consulte os jogos de hoje ou reveja os resultados encerrados abaixo.",
      showFinishedToggle: params.finishedMatchesCount > 0,
      relatedLinks: [{ href: "/", label: "Ver jogos de hoje" }],
    };
  }

  if (!params.hasActiveFilters && params.totalMatches === 0) {
    switch (params.context) {
      case "home":
        return {
          kind: "no_matches",
          title: "Não há partidas programadas para hoje.",
          description:
            "Confira a programação dos próximos dias ou explore as competições acompanhadas pelo site.",
          relatedLinks: [
            { href: "/jogos-de-amanha", label: "Ver jogos de amanhã" },
            { href: "/jogos-do-fim-de-semana", label: "Jogos do fim de semana" },
          ],
        };
      case "competition":
        return {
          kind: "no_matches",
          title:
            "Não existem partidas disponíveis para esta competição no período selecionado.",
          description:
            "Ainda não há confrontos agendados nos próximos dias para este torneio.",
          relatedLinks: [
            { href: "/", label: "Ver jogos de hoje" },
            { href: "/jogos-do-fim-de-semana", label: "Jogos do fim de semana" },
          ],
        };
      case "channel":
        return {
          kind: "no_matches",
          title: "Ainda não há transmissões confirmadas para estas partidas.",
          description:
            "Nenhuma partida nos próximos dias possui confirmação oficial neste canal até o momento.",
          relatedLinks: [
            { href: "/", label: "Ver jogos de hoje" },
            { href: "/jogos-de-amanha", label: "Ver jogos de amanhã" },
          ],
        };
      default:
        return {
          kind: "no_matches",
          title: "Não há partidas programadas para este período.",
          description:
            "Consulte a programação de hoje ou acompanhe os canais oficiais.",
          relatedLinks: [
            { href: "/", label: "Ver jogos de hoje" },
            { href: "/jogos-no-youtube", label: "Jogos no YouTube" },
          ],
        };
    }
  }

  return null;
}
