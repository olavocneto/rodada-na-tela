-- Store raw Gemini Grounding request (prompt, batch, config) and response (text, groundingMetadata)
-- for auditability, debugging, and prompt improvement.

CREATE TABLE public.gemini_broadcast_snapshots (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  sync_run_id UUID REFERENCES public.sync_runs(id) ON DELETE SET NULL,
  model TEXT NOT NULL,
  fixture_ids UUID[] NOT NULL DEFAULT '{}',
  request_payload JSONB NOT NULL,
  response_payload JSONB,
  error_message TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_gemini_broadcast_snapshots_created
  ON public.gemini_broadcast_snapshots (created_at DESC);

CREATE INDEX idx_gemini_broadcast_snapshots_sync_run
  ON public.gemini_broadcast_snapshots (sync_run_id);

ALTER TABLE public.gemini_broadcast_snapshots ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admins read gemini_broadcast_snapshots"
  ON public.gemini_broadcast_snapshots FOR SELECT
  TO authenticated
  USING (EXISTS (SELECT 1 FROM public.admin_users a WHERE a.user_id = (SELECT auth.uid())));
