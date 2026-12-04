-- North Star retention metric view (security_invoker = true so RLS on analytics_events is respected)
CREATE OR REPLACE VIEW public.mvp_north_star_retention
WITH (security_invoker = true) AS
WITH device_flags AS (
  SELECT
    fan_device_id,
    bool_or(event_name = 'match_marked') AS has_marked,
    bool_or(event_name = 'notification_permission_granted') AS has_push_granted,
    bool_or(event_name = 'user_returned_another_day') AS has_returned_another_day
  FROM public.analytics_events
  WHERE fan_device_id IS NOT NULL
  GROUP BY fan_device_id
)
SELECT
  count(*) AS total_devices,
  count(*) FILTER (WHERE has_marked) AS total_devices_with_marking,
  count(*) FILTER (WHERE has_marked AND has_push_granted) AS devices_marked_and_push_granted,
  count(*) FILTER (WHERE has_marked AND has_push_granted AND has_returned_another_day) AS devices_north_star_retained,
  COALESCE(
    round(
      100.0 * count(*) FILTER (WHERE has_marked AND has_push_granted AND has_returned_another_day)
      / NULLIF(count(*), 0),
      2
    ),
    0
  ) AS north_star_rate_pct
FROM device_flags;
