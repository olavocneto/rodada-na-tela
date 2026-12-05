-- Expand broadcasts to all Brazilian platforms, allow multiple channels per fixture,
-- add Gemini Grounding audit metadata, reset non-manual default broadcasts, and schedule sync-broadcasts.

ALTER TABLE public.broadcasts
  DROP CONSTRAINT IF EXISTS broadcasts_platform_check;

ALTER TABLE public.broadcasts
  ADD CONSTRAINT broadcasts_platform_check
  CHECK (
    platform IN (
      'youtube',
      'disney_plus',
      'tv_aberta',
      'tv_fechada',
      'ppv',
      'streaming_pago'
    )
  );

ALTER TABLE public.broadcasts
  DROP CONSTRAINT IF EXISTS broadcasts_fixture_id_region_code_platform_key;

CREATE UNIQUE INDEX IF NOT EXISTS idx_broadcasts_unique_channel
  ON public.broadcasts (
    fixture_id,
    region_code,
    COALESCE(platform, ''),
    COALESCE(lower(channel_name), '')
  );

ALTER TABLE public.broadcasts
  ADD COLUMN IF NOT EXISTS source_type TEXT CHECK (source_type IN ('manual', 'ai_grounded')),
  ADD COLUMN IF NOT EXISTS confidence TEXT CHECK (confidence IN ('high', 'medium', 'low')),
  ADD COLUMN IF NOT EXISTS source_urls JSONB NOT NULL DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS last_checked_at TIMESTAMPTZ;

CREATE INDEX IF NOT EXISTS idx_broadcasts_unconfirmed_checked
  ON public.broadcasts (fixture_id, last_checked_at)
  WHERE is_manual_override = false;

-- Reset old competition-default auto-generated broadcasts on upcoming fixtures
-- so Gemini Grounding can discover accurate per-match channels.
UPDATE public.broadcasts b
SET
  status = 'unconfirmed',
  platform = NULL,
  channel_name = NULL,
  official_url = NULL,
  verified_at = NULL,
  updated_at = now()
FROM public.fixtures f
WHERE b.fixture_id = f.id
  AND b.is_manual_override = false
  AND b.source_type IS NULL
  AND f.effective_status = 'scheduled'
  AND f.effective_kickoff_at >= now() - interval '6 hours';

-- Schedule sync-broadcasts daily at 06:15 BRT (09:15 UTC) via pg_cron + pg_net.
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_extension WHERE extname = 'pg_cron')
     AND EXISTS (SELECT 1 FROM pg_extension WHERE extname = 'pg_net') THEN
    PERFORM cron.schedule(
      'sync-broadcasts-daily',
      '15 9 * * *',
      $cron$
      SELECT net.http_post(
        url := (SELECT decrypted_secret FROM vault.decrypted_secrets WHERE name = 'app_url') || '/api/sync/broadcasts',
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
