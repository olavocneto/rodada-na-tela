# Anonymous Fan Identity with Admin-Only Supabase Auth

Fans in the MVP will not create accounts or log in; fixture markings and Web Push subscriptions are tied to an anonymous browser/device token persisted locally and synced to the backend. Supabase Auth is reserved exclusively for administrators accessing the manual curation area.

## Considered Options

- **Require Supabase Auth for fans**: Rejected because mandatory signup before marking a match adds high friction and contradicts the constraint against complex auth before validating core retention.
- **Supabase Anonymous Sign-Ins (`signInAnonymously`)**: Deferred unless needed for RLS ergonomics; a lightweight device/subscriber token keeps the fan table decoupled from `auth.users` and avoids polluting admin auth management.

## Consequences

- Markings and reminders do not sync across devices in the MVP; clearing browser storage or switching devices starts a new anonymous identity.
- Returning-user retention metrics are measured per browser/device identity rather than per logged-in account.
