# Use API-Football for Schedule Data and Gemini Grounding for Brazilian Broadcasts

API-Football v3 does not provide reliable Brazilian broadcast coverage, especially for free YouTube channels (such as CazéTV, GOAT, and state federation channels) or per-match TV/streaming splits (Globo, SporTV, Premiere, Prime Video, Max, Paramount+, ESPN/Disney+). Competition-level default rules also proved inaccurate because broadcast rights vary match-by-match.

We will use API-Football exclusively to sync competitions, teams, fixtures, kickoff times, and match statuses (`sync-fixtures`), while official Brazilian broadcasts are discovered per match by a separate `sync-broadcasts` job using **Gemini Grounding with Google Search** (`@google/genai`), complemented by manual curation in the admin area.

## Considered Options

- **Rely on API-Football / external TV-guide API**: Rejected because API-Football lacks structured Brazil streaming data and adding a second paid broadcast API increases cost and complexity before product validation.
- **Per-competition default broadcast rules**: Rejected because rights are fragmented across broadcasters per matchday (e.g., Brasileirão, Copa do Brasil, Libertadores, Paulistão).
- **Gemini Grounding with Google Search (per-competition/day batches)**: Chosen because it grounds answers in live Google Search results (`groundingChunks`), stores verifiable source URLs, and flags medium-confidence or ambiguous matches with `needs_review = true`.

## Consequences

- `sync-fixtures` creates fixtures without default broadcasts (`unconfirmed`).
- A separate `sync-broadcasts` job groups upcoming `scheduled` fixtures (7-day window) by `(competition, date)` and queries Gemini with Google Search, respecting a daily cooldown for `unconfirmed` matches and never overwriting `is_manual_override = true`.
- Matches confirmed as having no official broadcast in Brazil (`not_on_supported_platforms`) are stored for auditability in `/admin` and hidden from the public schedule.
- Official external watch URLs (`official_url`) are no longer generated or displayed in the public UI.
