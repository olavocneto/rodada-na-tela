-- Rodada na Tela - Initial PostgreSQL Schema for Supabase
-- All timestamps stored in UTC (timestamptz). Display and day slicing use America/Sao_Paulo.

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- 1. Competitions (17 initial Brazilian + European competitions, configurable in DB)
CREATE TABLE public.competitions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  api_football_league_id INTEGER UNIQUE,
  slug TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  short_name TEXT NOT NULL,
  country TEXT NOT NULL,
  is_active BOOLEAN NOT NULL DEFAULT true,
  default_platform TEXT CHECK (default_platform IN ('youtube', 'disney_plus')),
  default_channel_name TEXT,
  default_official_url TEXT,
  display_order INTEGER NOT NULL DEFAULT 100,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 2. Seasons
CREATE TABLE public.seasons (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  competition_id UUID NOT NULL REFERENCES public.competitions(id) ON DELETE CASCADE,
  year INTEGER NOT NULL,
  is_current BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (competition_id, year)
);

-- 3. Teams
CREATE TABLE public.teams (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  api_football_team_id INTEGER UNIQUE,
  slug TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  short_name TEXT NOT NULL,
  logo_url TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 4. Fixtures (Partidas)
-- Synced API-Football fields are stored separately from effective fields (ADR-0003).
CREATE TABLE public.fixtures (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  api_football_fixture_id INTEGER UNIQUE,
  competition_id UUID NOT NULL REFERENCES public.competitions(id) ON DELETE RESTRICT,
  season_id UUID REFERENCES public.seasons(id) ON DELETE SET NULL,
  home_team_id UUID NOT NULL REFERENCES public.teams(id) ON DELETE RESTRICT,
  away_team_id UUID NOT NULL REFERENCES public.teams(id) ON DELETE RESTRICT,
  slug TEXT NOT NULL UNIQUE,
  round_name TEXT,
  venue_name TEXT,
  synced_kickoff_at TIMESTAMPTZ NOT NULL,
  synced_status TEXT NOT NULL DEFAULT 'scheduled'
    CHECK (synced_status IN ('scheduled', 'live', 'finished', 'postponed', 'cancelled')),
  effective_kickoff_at TIMESTAMPTZ NOT NULL,
  effective_status TEXT NOT NULL DEFAULT 'scheduled'
    CHECK (effective_status IN ('scheduled', 'live', 'finished', 'postponed', 'cancelled')),
  home_score INTEGER,
  away_score INTEGER,
  needs_review BOOLEAN NOT NULL DEFAULT false,
  last_synced_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_fixtures_effective_kickoff_at ON public.fixtures (effective_kickoff_at);
CREATE INDEX idx_fixtures_competition_kickoff ON public.fixtures (competition_id, effective_kickoff_at);
CREATE INDEX idx_fixtures_needs_review ON public.fixtures (needs_review) WHERE needs_review = true;
CREATE INDEX idx_fixtures_home_team ON public.fixtures (home_team_id);
CREATE INDEX idx_fixtures_away_team ON public.fixtures (away_team_id);

-- 5. Broadcasts (Transmissões oficiais no Brasil: YouTube aberto e Disney+)
CREATE TABLE public.broadcasts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  fixture_id UUID NOT NULL REFERENCES public.fixtures(id) ON DELETE CASCADE,
  status TEXT NOT NULL DEFAULT 'unconfirmed'
    CHECK (status IN ('confirmed', 'unconfirmed', 'not_on_supported_platforms')),
  platform TEXT CHECK (platform IN ('youtube', 'disney_plus')),
  channel_name TEXT,
  official_url TEXT,
  region_code TEXT NOT NULL DEFAULT 'BR',
  is_manual_override BOOLEAN NOT NULL DEFAULT false,
  verified_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (fixture_id, region_code, platform)
);

CREATE INDEX idx_broadcasts_fixture_id ON public.broadcasts (fixture_id);
CREATE INDEX idx_broadcasts_status_platform ON public.broadcasts (status, platform);

-- 6. Admin users (Supabase Auth reserved for admins only - ADR-0002)
CREATE TABLE public.admin_users (
  user_id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email TEXT NOT NULL UNIQUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 7. Manual corrections (Correções Manuais auditadas - ADR-0003)
CREATE TABLE public.manual_corrections (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  entity_type TEXT NOT NULL CHECK (entity_type IN ('fixture', 'broadcast')),
  entity_id UUID NOT NULL,
  field_name TEXT NOT NULL CHECK (
    field_name IN (
      'kickoff_at',
      'status',
      'platform',
      'channel_name',
      'official_url',
      'region_code',
      'broadcast_status'
    )
  ),
  override_value TEXT NOT NULL,
  source TEXT NOT NULL,
  verified_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  verified_by UUID NOT NULL REFERENCES public.admin_users(user_id) ON DELETE RESTRICT,
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_manual_corrections_active
  ON public.manual_corrections (entity_type, entity_id, field_name)
  WHERE is_active = true;

-- 8. Anonymous fan devices (Torcedor anônimo - ADR-0002)
CREATE TABLE public.fan_devices (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  device_token TEXT NOT NULL UNIQUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  last_seen_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 9. Fixture reminders / Markings (Marcações)
CREATE TABLE public.fixture_reminders (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  fan_device_id UUID NOT NULL REFERENCES public.fan_devices(id) ON DELETE CASCADE,
  fixture_id UUID NOT NULL REFERENCES public.fixtures(id) ON DELETE CASCADE,
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (fan_device_id, fixture_id)
);

CREATE INDEX idx_fixture_reminders_fixture_active
  ON public.fixture_reminders (fixture_id)
  WHERE is_active = true;
CREATE INDEX idx_fixture_reminders_device_active
  ON public.fixture_reminders (fan_device_id)
  WHERE is_active = true;

-- 10. Web Push subscriptions
CREATE TABLE public.push_subscriptions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  fan_device_id UUID NOT NULL REFERENCES public.fan_devices(id) ON DELETE CASCADE,
  endpoint TEXT NOT NULL UNIQUE,
  p256dh TEXT NOT NULL,
  auth TEXT NOT NULL,
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_push_subscriptions_device_active
  ON public.push_subscriptions (fan_device_id)
  WHERE is_active = true;

-- 11. Notification deliveries (Idempotency guarantee)
CREATE TABLE public.notification_deliveries (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  push_subscription_id UUID NOT NULL REFERENCES public.push_subscriptions(id) ON DELETE CASCADE,
  fixture_id UUID NOT NULL REFERENCES public.fixtures(id) ON DELETE CASCADE,
  event_type TEXT NOT NULL CHECK (
    event_type IN (
      'kickoff_15m',
      'kickoff_changed',
      'postponed',
      'cancelled',
      'broadcast_changed'
    )
  ),
  event_fingerprint TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('sent', 'failed', 'expired')),
  error_message TEXT,
  sent_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (push_subscription_id, fixture_id, event_type, event_fingerprint)
);

CREATE INDEX idx_notification_deliveries_fixture ON public.notification_deliveries (fixture_id);

-- 12. Sync runs (Observability & quota tracking)
CREATE TABLE public.sync_runs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  job_name TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('running', 'succeeded', 'failed')),
  requests_used INTEGER NOT NULL DEFAULT 0,
  fixtures_upserted INTEGER NOT NULL DEFAULT 0,
  changes_detected INTEGER NOT NULL DEFAULT 0,
  error_message TEXT,
  started_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  finished_at TIMESTAMPTZ
);

CREATE INDEX idx_sync_runs_started_at ON public.sync_runs (started_at DESC);

-- 13. First-party analytics events
CREATE TABLE public.analytics_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  fan_device_id UUID REFERENCES public.fan_devices(id) ON DELETE SET NULL,
  event_name TEXT NOT NULL,
  fixture_id UUID REFERENCES public.fixtures(id) ON DELETE SET NULL,
  properties JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_analytics_events_name_created ON public.analytics_events (event_name, created_at DESC);
CREATE INDEX idx_analytics_events_device_created ON public.analytics_events (fan_device_id, created_at DESC);

-- ============================================================================
-- Row Level Security (RLS)
-- Enabled on every table in public schema.
-- ============================================================================

ALTER TABLE public.competitions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.seasons ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.teams ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.fixtures ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.broadcasts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.admin_users ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.manual_corrections ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.fan_devices ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.fixture_reminders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.push_subscriptions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notification_deliveries ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.sync_runs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.analytics_events ENABLE ROW LEVEL SECURITY;

-- Public read access for schedule entities
CREATE POLICY "Public read competitions"
  ON public.competitions FOR SELECT
  TO anon, authenticated
  USING (true);

CREATE POLICY "Public read seasons"
  ON public.seasons FOR SELECT
  TO anon, authenticated
  USING (true);

CREATE POLICY "Public read teams"
  ON public.teams FOR SELECT
  TO anon, authenticated
  USING (true);

CREATE POLICY "Public read fixtures"
  ON public.fixtures FOR SELECT
  TO anon, authenticated
  USING (true);

CREATE POLICY "Public read broadcasts"
  ON public.broadcasts FOR SELECT
  TO anon, authenticated
  USING (true);

-- Admin-only read/write policies (verified against admin_users)
CREATE POLICY "Admins read own admin record"
  ON public.admin_users FOR SELECT
  TO authenticated
  USING ((SELECT auth.uid()) = user_id);

CREATE POLICY "Admins manage competitions"
  ON public.competitions FOR ALL
  TO authenticated
  USING (EXISTS (SELECT 1 FROM public.admin_users a WHERE a.user_id = (SELECT auth.uid())))
  WITH CHECK (EXISTS (SELECT 1 FROM public.admin_users a WHERE a.user_id = (SELECT auth.uid())));

CREATE POLICY "Admins manage fixtures"
  ON public.fixtures FOR ALL
  TO authenticated
  USING (EXISTS (SELECT 1 FROM public.admin_users a WHERE a.user_id = (SELECT auth.uid())))
  WITH CHECK (EXISTS (SELECT 1 FROM public.admin_users a WHERE a.user_id = (SELECT auth.uid())));

CREATE POLICY "Admins manage broadcasts"
  ON public.broadcasts FOR ALL
  TO authenticated
  USING (EXISTS (SELECT 1 FROM public.admin_users a WHERE a.user_id = (SELECT auth.uid())))
  WITH CHECK (EXISTS (SELECT 1 FROM public.admin_users a WHERE a.user_id = (SELECT auth.uid())));

CREATE POLICY "Admins manage manual_corrections"
  ON public.manual_corrections FOR ALL
  TO authenticated
  USING (EXISTS (SELECT 1 FROM public.admin_users a WHERE a.user_id = (SELECT auth.uid())))
  WITH CHECK (EXISTS (SELECT 1 FROM public.admin_users a WHERE a.user_id = (SELECT auth.uid())));

CREATE POLICY "Admins read sync_runs"
  ON public.sync_runs FOR SELECT
  TO authenticated
  USING (EXISTS (SELECT 1 FROM public.admin_users a WHERE a.user_id = (SELECT auth.uid())));

CREATE POLICY "Admins read analytics_events"
  ON public.analytics_events FOR SELECT
  TO authenticated
  USING (EXISTS (SELECT 1 FROM public.admin_users a WHERE a.user_id = (SELECT auth.uid())));

-- fan_devices, fixture_reminders, push_subscriptions, and notification_deliveries
-- are written/read exclusively through server-side Next.js Route Handlers and Edge Functions
-- using the server secret key, so anon/authenticated have no direct table policies.
