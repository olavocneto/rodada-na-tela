# Use API-Football Only for Schedule Data and Curate Broadcasts Locally

API-Football v3 does not provide reliable Brazilian broadcast coverage, especially for free YouTube channels (such as CazéTV, GOAT, and state federation channels) with official URLs. We will use API-Football exclusively to sync competitions, teams, fixtures, kickoff times, and match statuses, while broadcasts (YouTube aberto and Disney+) are populated via per-competition default rules and manual curation in the admin area.

## Considered Options

- **Rely on API-Football / external TV-guide API**: Rejected because API-Football lacks structured Brazil streaming data and adding a second paid broadcast API increases cost and complexity before product validation.
- **Automated web scraping or AI lookup**: Rejected due to fragility, legal/ToS risk, and the explicit constraint against using AI to discover or invent schedules.

## Consequences

- There is no external `refresh-broadcasts` sync job; broadcast accuracy depends on competition-level defaults and admin curation.
- Every fixture carries an explicit broadcast state (`confirmed`, `unconfirmed`, `not_on_supported_platforms`) so missing curation is never misrepresented as "not broadcast anywhere".
