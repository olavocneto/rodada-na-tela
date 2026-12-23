-- Instagram automated publishing: publication history, public media bucket, and pg_cron schedule.
-- Runs every Wednesday, Saturday, and Sunday at 08:00 BRT (11:00 UTC).

-- 1. Social publications audit & idempotency table
CREATE TABLE public.social_publications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  sync_run_id UUID REFERENCES public.sync_runs(id) ON DELETE SET NULL,
  platform TEXT NOT NULL CHECK (platform IN ('instagram')),
  publication_type TEXT NOT NULL CHECK (publication_type IN ('feed', 'story')),
  date_key_brt DATE NOT NULL,
  slot_index SMALLINT NOT NULL DEFAULT 0 CHECK (slot_index >= 0),
  status TEXT NOT NULL CHECK (status IN ('pending', 'published', 'failed', 'skipped')),
  match_count INTEGER NOT NULL DEFAULT 0 CHECK (match_count >= 0),
  slide_count INTEGER NOT NULL DEFAULT 0 CHECK (slide_count >= 0),
  caption TEXT,
  image_urls JSONB NOT NULL DEFAULT '[]'::jsonb,
  instagram_container_id TEXT,
  instagram_media_id TEXT,
  error_message TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  published_at TIMESTAMPTZ
);

CREATE INDEX idx_social_publications_sync_run_id
  ON public.social_publications (sync_run_id)
  WHERE sync_run_id IS NOT NULL;

CREATE INDEX idx_social_publications_date_created
  ON public.social_publications (date_key_brt DESC, created_at DESC);

CREATE INDEX idx_social_publications_lookup
  ON public.social_publications (platform, publication_type, date_key_brt, slot_index, status);

ALTER TABLE public.social_publications ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admins read social_publications"
  ON public.social_publications FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1
      FROM public.admin_users a
      WHERE a.user_id = (SELECT auth.uid())
    )
  );

-- 2. Public Storage bucket for generated JPEG social creatives
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'social-media',
  'social-media',
  true,
  8388608,
  ARRAY['image/jpeg', 'image/png']
)
ON CONFLICT (id) DO NOTHING;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_policies
    WHERE schemaname = 'storage'
      AND tablename = 'objects'
      AND policyname = 'Public read social-media bucket'
  ) THEN
    CREATE POLICY "Public read social-media bucket"
      ON storage.objects FOR SELECT
      TO anon, authenticated
      USING (bucket_id = 'social-media');
  END IF;
END
$$;

-- 3. Schedule Instagram daily schedule publication:
--    Wednesday (3), Saturday (6), Sunday (0) at 08:00 BRT (11:00 UTC).
--    Requires Vault secrets `app_url` and `sync_cron_secret`.
DO $$
DECLARE
  existing_job_id BIGINT;
BEGIN
  IF EXISTS (SELECT 1 FROM pg_extension WHERE extname = 'pg_cron')
     AND EXISTS (SELECT 1 FROM pg_extension WHERE extname = 'pg_net') THEN
    SELECT jobid INTO existing_job_id
    FROM cron.job
    WHERE jobname = 'publish-instagram-schedule'
    LIMIT 1;

    IF existing_job_id IS NOT NULL THEN
      PERFORM cron.unschedule(existing_job_id);
    END IF;

    PERFORM cron.schedule(
      'publish-instagram-schedule',
      '0 11 * * 0,3,6',
      $cron$
      SELECT net.http_post(
        url := (SELECT decrypted_secret FROM vault.decrypted_secrets WHERE name = 'app_url') || '/api/social/instagram/publish',
        headers := jsonb_build_object(
          'Content-Type', 'application/json',
          'Authorization', 'Bearer ' || (SELECT decrypted_secret FROM vault.decrypted_secrets WHERE name = 'sync_cron_secret')
        ),
        body := '{}'::jsonb,
        timeout_milliseconds := 60000
      );
      $cron$
    );
  END IF;
END
$$;
