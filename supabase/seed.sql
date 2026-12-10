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
  ('uefa-champions-league', 'UEFA Champions League', 'Champions League', 'Europe', 2, NULL, NULL, 6),
  ('uefa-europa-league', 'UEFA Europa League', 'Liga Europa', 'Europe', 3, NULL, NULL, 13),
  ('uefa-conference-league', 'UEFA Conference League', 'Liga Conferência', 'Europe', 848, NULL, NULL, 14)
ON CONFLICT (slug) DO NOTHING;

-- Seed sample teams, today's fixtures (in America/Sao_Paulo), and broadcasts
INSERT INTO public.teams (slug, name, short_name, api_football_team_id)
VALUES
  ('arsenal', 'Arsenal', 'ARS', 42),
  ('liverpool', 'Liverpool', 'LIV', 40),
  ('bayern-munique', 'Bayern de Munique', 'BAY', 157),
  ('borussia-dortmund', 'Borussia Dortmund', 'BVB', 165),
  ('corinthians', 'Corinthians', 'COR', 131),
  ('sao-paulo', 'São Paulo', 'SAO', 126),
  ('flamengo', 'Flamengo', 'FLA', 127),
  ('palmeiras', 'Palmeiras', 'PAL', 121)
ON CONFLICT (slug) DO NOTHING;

WITH today_brt AS (
  SELECT (now() AT TIME ZONE 'America/Sao_Paulo')::date AS d
)
INSERT INTO public.fixtures (
  api_football_fixture_id,
  competition_id,
  home_team_id,
  away_team_id,
  slug,
  round_name,
  venue_name,
  synced_kickoff_at,
  synced_status,
  effective_kickoff_at,
  effective_status,
  last_synced_at
)
SELECT
  900101,
  (SELECT id FROM public.competitions WHERE slug = 'premier-league'),
  (SELECT id FROM public.teams WHERE slug = 'arsenal'),
  (SELECT id FROM public.teams WHERE slug = 'liverpool'),
  'arsenal-x-liverpool-' || to_char(today_brt.d, 'YYYY-MM-DD') || '-900101',
  'Rodada 15',
  'Emirates Stadium',
  (today_brt.d::timestamp + time '13:30') AT TIME ZONE 'America/Sao_Paulo',
  'scheduled',
  (today_brt.d::timestamp + time '13:30') AT TIME ZONE 'America/Sao_Paulo',
  'scheduled',
  now()
FROM today_brt
ON CONFLICT (api_football_fixture_id) DO NOTHING;

INSERT INTO public.broadcasts (fixture_id, status, platform, channel_name, official_url, region_code, is_manual_override, verified_at)
SELECT
  f.id,
  'confirmed',
  'disney_plus',
  'ESPN / Disney+',
  'https://www.disneyplus.com/pt-br',
  'BR',
  false,
  now()
FROM public.fixtures f
WHERE f.api_football_fixture_id = 900101
ON CONFLICT (fixture_id, region_code, platform) DO NOTHING;
