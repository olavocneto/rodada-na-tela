-- Schedule dispatch-reminders every 1 minute via pg_cron.
-- Requires Vault secrets `app_url` (Next.js deployment URL) and `sync_cron_secret`.

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_extension WHERE extname = 'pg_cron')
     AND EXISTS (SELECT 1 FROM pg_extension WHERE extname = 'pg_net') THEN
    PERFORM cron.schedule(
      'dispatch-reminders-every-minute',
      '* * * * *',
      $cron$
      SELECT net.http_post(
        url := (SELECT decrypted_secret FROM vault.decrypted_secrets WHERE name = 'app_url') || '/api/reminders/dispatch',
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
