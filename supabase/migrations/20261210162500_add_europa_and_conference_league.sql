-- Add UEFA Europa League (3) and UEFA Conference League (848) to active competitions
INSERT INTO public.competitions (slug, name, short_name, country, api_football_league_id, default_platform, default_channel_name, display_order)
VALUES
  ('uefa-europa-league', 'UEFA Europa League', 'Liga Europa', 'Europe', 3, NULL, NULL, 13),
  ('uefa-conference-league', 'UEFA Conference League', 'Liga Conferência', 'Europe', 848, NULL, NULL, 14)
ON CONFLICT (slug) DO NOTHING;
