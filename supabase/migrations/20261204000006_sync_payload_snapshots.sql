-- Store raw API-Football response payloads in Supabase for auditability and local/dev replay without spending API credits.

CREATE TABLE public.sync_payload_snapshots (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  date_key TEXT NOT NULL,
  request_url TEXT NOT NULL,
  payload JSONB NOT NULL,
  fetched_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_sync_payload_snapshots_date_fetched
  ON public.sync_payload_snapshots (date_key, fetched_at DESC);

ALTER TABLE public.sync_payload_snapshots ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admins read sync_payload_snapshots"
  ON public.sync_payload_snapshots FOR SELECT
  TO authenticated
  USING (EXISTS (SELECT 1 FROM public.admin_users a WHERE a.user_id = (SELECT auth.uid())));
