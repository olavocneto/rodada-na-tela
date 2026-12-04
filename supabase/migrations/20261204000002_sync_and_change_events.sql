-- Add fixture_change_events for notification dispatch + daily pg_cron schedule for sync-fixtures

CREATE TABLE public.fixture_change_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  fixture_id UUID NOT NULL REFERENCES public.fixtures(id) ON DELETE CASCADE,
  event_type TEXT NOT NULL CHECK (
    event_type IN ('kickoff_changed', 'postponed', 'cancelled', 'broadcast_changed')
  ),
  event_fingerprint TEXT NOT NULL,
  payload JSONB NOT NULL DEFAULT '{}'::jsonb,
  processed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (fixture_id, event_type, event_fingerprint)
);

CREATE INDEX idx_fixture_change_events_unprocessed
  ON public.fixture_change_events (created_at)
  WHERE processed_at IS NULL;

ALTER TABLE public.fixture_change_events ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admins read fixture_change_events"
  ON public.fixture_change_events FOR SELECT
  TO authenticated
  USING (EXISTS (SELECT 1 FROM public.admin_users a WHERE a.user_id = (SELECT auth.uid())));

-- Schedule daily sync-fixtures at 06:00 BRT (09:00 UTC) when pg_cron and pg_net are available.
-- Requires Vault secrets `project_url` and `sync_cron_secret` configured in Supabase.
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_extension WHERE extname = 'pg_cron')
     AND EXISTS (SELECT 1 FROM pg_extension WHERE extname = 'pg_net') THEN
    PERFORM cron.schedule(
      'sync-fixtures-daily',
      '0 9 * * *',
      $cron$
      SELECT net.http_post(
        url := (SELECT decrypted_secret FROM vault.decrypted_secrets WHERE name = 'project_url') || '/functions/v1/sync-fixtures',
        headers := jsonb_build_object(
          'Content-Type', 'application/json',
          'Authorization', 'Bearer ' || (SELECT decrypted_secret FROM vault.decrypted_secrets WHERE name = 'sync_cron_secret')
        ),
        body := '{}'::jsonb
      );
      $cron$
    );
  END IF;
END
$$;
