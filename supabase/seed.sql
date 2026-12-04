-- Seed initial 17 competitions for Rodada na Tela
INSERT INTO public.competitions (slug, name, short_name, country, api_football_league_id, default_platform, default_channel_name, display_order)
VALUES
  ('campeonato-paulista', 'Campeonato Paulista', 'Paulistão', 'Brazil', 475, 'youtube', 'CazéTV / Paulistão', 10),
  ('campeonato-carioca', 'Campeonato Carioca', 'Cariocão', 'Brazil', 624, 'youtube', 'Canal GOAT', 20),
  ('campeonato-mineiro', 'Campeonato Mineiro', 'Mineiro', 'Brazil', 629, NULL, NULL, 30),
  ('campeonato-gaucho', 'Campeonato Gaúcho', 'Gauchão', 'Brazil', 477, NULL, NULL, 40),
  ('campeonato-baiano', 'Campeonato Baiano', 'Baianão', 'Brazil', 602, NULL, NULL, 50),
  ('campeonato-pernambucano', 'Campeonato Pernambucano', 'Pernambucano', 'Brazil', 628, NULL, NULL, 60),
  ('brasileirao-serie-a', 'Brasileirão Série A', 'Brasileirão A', 'Brazil', 71, NULL, NULL, 1),
  ('brasileirao-serie-b', 'Brasileirão Série B', 'Brasileirão B', 'Brazil', 72, NULL, NULL, 5),
  ('copa-do-brasil', 'Copa do Brasil', 'Copa do Brasil', 'Brazil', 73, NULL, NULL, 2),
  ('libertadores', 'CONMEBOL Libertadores', 'Libertadores', 'South America', 13, 'disney_plus', 'ESPN / Disney+', 3),
  ('copa-sul-americana', 'CONMEBOL Sul-Americana', 'Sul-Americana', 'South America', 11, 'disney_plus', 'ESPN / Disney+', 4),
  ('premier-league', 'Premier League', 'Premier League', 'England', 39, 'disney_plus', 'ESPN / Disney+', 7),
  ('la-liga', 'La Liga', 'La Liga', 'Spain', 140, 'disney_plus', 'ESPN / Disney+', 8),
  ('serie-a-italia', 'Serie A Italiana', 'Serie A', 'Italy', 135, 'disney_plus', 'ESPN / Disney+', 9),
  ('bundesliga', 'Bundesliga', 'Bundesliga', 'Germany', 78, 'youtube', 'CazéTV / Canal GOAT', 11),
  ('ligue-1', 'Ligue 1', 'Ligue 1', 'France', 61, 'youtube', 'CazéTV', 12),
  ('uefa-champions-league', 'UEFA Champions League', 'Champions League', 'Europe', 2, NULL, NULL, 6)
ON CONFLICT (slug) DO NOTHING;
