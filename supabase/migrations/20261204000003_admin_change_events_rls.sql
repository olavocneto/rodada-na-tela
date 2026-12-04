-- Allow authenticated admins (verified in admin_users) to insert/update fixture_change_events
-- when applying manual corrections.

CREATE POLICY "Admins manage fixture_change_events"
  ON public.fixture_change_events FOR ALL
  TO authenticated
  USING (EXISTS (SELECT 1 FROM public.admin_users a WHERE a.user_id = (SELECT auth.uid())))
  WITH CHECK (EXISTS (SELECT 1 FROM public.admin_users a WHERE a.user_id = (SELECT auth.uid())));
