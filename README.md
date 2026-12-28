# Rodada na Tela

**Producao:** https://www.rodadanatela.com.br/

Agenda brasileira de futebol que mostra onde assistir cada partida oficialmente no Brasil (TV aberta, TV fechada, YouTube, pay-per-view e streaming), sem exigir cadastro.

---

## Para usuarios

- **Agendas:** jogos de hoje (`/`), amanha (`/jogos-de-amanha`) e fim de semana (`/jogos-do-fim-de-semana`), alem de paginas por canal (`CazeTV`, `Globo`, `SporTV`, `Premiere`, `Prime Video`, `ESPN`, `Disney+`, `YouTube`), competicao (`/competicoes/[slug]`), time (`/times/[slug]`) e partida (`/jogos/[slug]`).
- **Status de transmissao:** `Confirmada` (canal oficial verificado), `Nao confirmada` (aguardando verificacao) e `Sem transmissao no Brasil` (mantida para auditoria e oculta na agenda publica).
- **Minha Maratona (`/minha-maratona`):** marcacao local de partidas para montar uma sequencia cronologica do dia ou fim de semana, com geracao de imagem para compartilhamento e lembretes opcionais via Web Push.
- **Privacidade:** visitantes nao criam conta; marcacoes e inscricoes de notificacao ficam vinculadas a um token anonimo do navegador/dispositivo.

---

## Arquitetura e stack

- **Frontend / Server:** Next.js `16.5.0` (App Router, Turbopack), React `19.3.1`, TypeScript `5`, Tailwind CSS `4.3.3` (`Node.js v26.13.1` em `.nvmrc`).
- **Backend / Dados:** Supabase (PostgreSQL, Auth apenas para administradores, Storage bucket `social-media`, Edge Functions e `pg_cron`/`pg_net`). Sem variaveis do Supabase, o app usa fallback local em JSON com seed.
- **Integracoes:**
  - API-Football v3: sincronizacao de competicoes, times, partidas, horarios e status (`sync-fixtures`).
  - Gemini com Google Search grounding (`@google/genai`): descoberta diaria de transmissoes oficiais no Brasil (`sync-broadcasts`).
  - Web Push (`web-push` + VAPID): envio de lembretes antes do inicio das partidas.
  - Instagram Graph API + `sharp`: geracao e publicacao automatica de criativos (`social_publications`).
  - Analytics: `@vercel/analytics` e `/api/analytics`.
- **Qualidade:** Vitest (`vitest run`) e ESLint (`eslint-config-next`).

### Decisoes principais

- `docs/adr/0001-api-football-fixtures-only-manual-broadcasts.md`: API-Football apenas para grade de jogos; Gemini Grounding e curadoria manual para transmissoes.
- `docs/adr/0002-anonymous-fan-identity-admin-only-auth.md`: identidade anonima para torcedores; Supabase Auth restrito ao `/admin`.
- `docs/adr/0003-field-level-manual-overrides-with-review-flag.md`: correcoes manuais por campo separadas de `synced_*`, nunca sobrescritas pelo sync e com flag `needs_review`.

---

## Estrutura principal

```text
src/app/            # Paginas publicas, /admin, SEO e rotas /api
src/components/     # Componentes publicos e administrativos
src/lib/            # Dominio, dados, sync, push, instagram, admin e SEO
supabase/functions/ # Edge Function sync-fixtures
supabase/migrations/# Schema, RLS, Storage e agendamentos pg_cron
docs/adr/           # Registros de decisao arquitetural
```

---

## Jobs agendados (`pg_cron`)

Requer secrets `project_url`, `app_url` e `sync_cron_secret` no Supabase Vault.

| Job | Cron (UTC) | Destino |
| --- | --- | --- |
| `sync-fixtures-daily` | `0 9 * * *` | `/functions/v1/sync-fixtures` |
| `sync-broadcasts-daily` | `15 9 * * *` | `POST /api/sync/broadcasts` |
| `dispatch-reminders-every-minute` | `* * * * *` | `POST /api/reminders/dispatch` |
| `publish-instagram-schedule` | `0 11 * * 0,3,6` | `POST /api/social/instagram/publish` |

---

## Desenvolvimento local

```bash
npm install
cp .env.example .env.local
npm run dev
```

Acesse http://localhost:3000. As variaveis de ambiente (Supabase, API-Football, Gemini, VAPID e Instagram) estao documentadas em `.env.example`.

### Scripts

| Comando | Descricao |
| --- | --- |
| `npm run dev` | Servidor de desenvolvimento Next.js |
| `npm run build` | Build de producao |
| `npm run start` | Executa o build de producao |
| `npm run lint` | Executa o ESLint |
| `npm test` | Executa os testes com Vitest |
| `npm run db:migrate` | Aplica migrations no Supabase remoto |
| `npm run functions:deploy` | Faz deploy das Edge Functions |
| `npm run deploy` | Executa `db:migrate` e `functions:deploy` |

---

## Referencias

- [GLOSSARY.md](GLOSSARY.md) — Glossario do dominio
- [AGENTS.md](AGENTS.md) — Instrucoes do repositorio
- [docs/adr/](docs/adr/) — Decisoes de arquitetura
- [public/llms.txt](public/llms.txt) — Resumo das rotas publicas
