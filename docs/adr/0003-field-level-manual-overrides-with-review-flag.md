# Field-Level Manual Overrides with Upstream Drift Review Flag

Manual corrections are stored as field-level overrides separate from the raw fields synced from API-Football (`synced_kickoff_at`, `synced_status`). The sync job updates only the `synced_*` columns and never overwrites an active manual override; if a subsequent sync detects that the upstream API value changed again on a manually overridden field, it flags the fixture with `needs_review = true` for admin inspection.

## Considered Options

- **Boolean `is_locked` flag on the fixture row**: Rejected because locking the entire row prevents legitimate upstream updates (such as a match postponement) from ever surfacing, leaving stale kickoffs silently on the schedule.
- **Last-write-wins**: Rejected because it violates the hard constraint that sync must never erase manual corrections.

## Consequences

- Every fixture displays effective values computed from active overrides falling back to synced values.
- The admin panel needs a small "Needs review" filter so curators notice when upstream schedules drift after a manual correction.
