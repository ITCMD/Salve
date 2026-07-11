# Salve

*A private space for the hard conversations that matter — with the people who matter.*

Salve is a self-hostable, privacy-focused PWA that uses AI plus proven communication
frameworks to help people talk through hard things in important relationships. It learns a
compact, user-editable model of how each person communicates, coaches them 1:1, helps them
prepare for difficult conversations, and can quietly mediate live conversations between two
users — without ever leaking one person's private data to the other.

![Me tab](docs/screenshots/06-me-coach.png)

## What's inside (MVP = spec Phases 0–2)

- **Me** — private self-reflection chat with the coach, plus a localized **Get help now**
  crisis button (US 988 etc., admin-configurable).
- **Pre-Chat** — a guided prep wizard (specific feelings → causes → needs → their side →
  opener) that produces a **Conversation Card** you can keep beside you while you talk.
- **Chat** — realtime Salve↔Salve conversations over WebSocket with:
  - a **proactive intervention layer**: heated drafts are privately held with a coaching
    card (*Improve / send suggestion / edit / send anyway*) — never blocked, never auto-edited,
    rate-limited, admin-tunable (off / gentle / active);
  - an **escalation watch** that privately offers each side a reset drawn from their *own*
    calming strategies, and feeds **tiered model escalation** (silently switch to a stronger
    model at roadblocks, with a subtle note);
  - a manual **✦ Improve** button on the composer;
  - **copy/paste mode** for people not on Salve (interpret their texts, draft replies to copy);
  - **topics** with per-topic memory for arguments that keep coming back.
- **SysMem** — everything the coach knows, viewable and editable: compact memory, topic
  notes, your profile, and the exact **neutralized hints** other users' coaches can see.
- **Biblical Wisdom mode** — per-user opt-in at onboarding (and in SysMem): coaching rooted
  in Scripture's teaching on gentleness, listening, and forgiveness. Shapes how the coach
  counsels *you*; never pushed on the person you're talking with.
- **Onboarding** — warm, non-clinical wizard: patterns (framed with dignity), strengths &
  weaknesses, triggers, what helps, calming strategies, faith preference.
- **Accounts & recovery** — Argon2id passwords, httpOnly sessions, one-time **recovery code**
  (no admin escrow), password-encrypted **export/import** backups.
- **Admin** — AI providers (Claude / Gemini / ChatGPT / OpenAI-compatible incl. Ollama, with
  tiers), intervention sensitivity, registration & invite links, crisis resources, user list
  (account metadata only — encryption means an admin *can't* browse user content).
- **PWA** — installable, offline shell, mobile bottom tabs / desktop rail.
- **Languages** — English and Spanish, switchable on the sign-in screen and in
  Settings; the AI coach replies in the user's language too (each user picks
  their own). Adding a language = one dictionary file (`client/src/i18n.es.ts`
  as the template; `node scripts/check-i18n.mjs` verifies coverage).

Works **out of the box with no API key**: a built-in demo coach (clearly labeled) covers the
full flow until you connect a real provider.

## Security model (spec §5)

Envelope encryption, three layers:

```
MASTER_KEY (env var / data/master.key — never in the DB)
  └─ wraps each user's random 256-bit UserKey
       ├─ recovery code wraps a second copy of UserKey (self-serve recovery, no admin escrow)
       └─ wraps per-conversation keys (one per participant)
            └─ AES-256-GCM encrypts every sensitive field: profiles, memory, topics,
               messages, names, hints
```

- Another **user** never receives your plaintext: cross-user features share only safe basics
  (name/parent status) and **neutralized hints** — 3–6 generic style guidelines derived from
  your triggers, never attributed, never shown in their UI.
- An **admin** browsing the DB sees ciphertext only. (A determined root admin with the master
  key is explicitly out of MVP scope — accepted trade-off D3.)
- The smoke test verifies at-rest encryption by scanning the raw DB file for plaintext.

## Quickstart

> **Node 22.13+** required (uses the built-in `node:sqlite` — zero DB dependencies).

```sh
npm install
npm run dev        # server :8787 + Vite client :5173 (proxied)
```

Open http://localhost:5173 — the **first account created becomes the server admin**.

Production (single process serving the built client):

```sh
npm run build
npm start          # http://localhost:8787
```

### ⚠ If this folder lives in Google Drive / OneDrive / Dropbox

Cloud-synced virtual drives can't handle `node_modules` (you'll see `EPERM`/`EBADF` from npm).
Use the included helper, which mirrors the project to a real disk and runs everything there:

```powershell
./dev-local.ps1          # sync + install + dev servers
./dev-local.ps1 build    # production build
./dev-local.ps1 start    # production server
./dev-local.ps1 smoke    # end-to-end API test
```

Your edits stay here; re-run the script to sync + relaunch.

### Docker

```sh
docker compose up -d     # http://localhost:8787
```

> If you ever regenerate `package-lock.json` on Windows, do it inside a Linux container
> (`docker run --rm -v .:/src -w /src node:22-alpine npm install --package-lock-only`) —
> npm on Windows records only Windows platform binaries in the lockfile (npm/cli#4828),
> which breaks the Docker build's `npm ci`.

Set `MASTER_KEY` in the environment for a stable key (recommended — see `.env.example`),
and put a TLS reverse proxy (Caddy/Traefik/nginx) in front: HTTPS is required for PWA
install and secure cookies beyond localhost.

### Fully-private AI with Ollama

1. Uncomment the `ollama` service in `docker-compose.yml` and `docker compose up -d`.
2. `docker compose exec ollama ollama pull llama3.1`
3. In Salve: **Admin → AI providers → Add provider** → *OpenAI-compatible*,
   base URL `http://ollama:11434/v1`, model `llama3.1` → **Make default**.

With Ollama, intimate content never leaves your server. With cloud providers (Claude,
Gemini, ChatGPT), users see a one-time consent notice and a persistent provider indicator.

## Testing

```sh
npm run smoke                 # 35-check end-to-end test: auth, onboarding, hints, SSE
                              # coaching, discovery, WS chat, interventions, recovery,
                              # export/import, at-rest encryption
npm run typecheck -w server
npm run typecheck -w client
```

## Project layout

```
server/src/
  index.ts          Fastify bootstrap, static serving, WS attach
  config.ts         env + master key handling
  db.ts             node:sqlite schema
  crypto.ts         envelope encryption, Argon2id (scrypt fallback), recovery codes
  keys.ts           user/conversation key unwrapping
  auth.ts           signup/login/recovery/sessions
  store.ts          encrypted data access (profiles, memory, topics, messages)
  ws.ts             realtime gateway + intervention/escalation events
  ai/
    providers.ts    one interface: OpenAI-protocol, Anthropic, Google, demo
    proxy.ts        prompt assembly, tier escalation, roadblock classifier
    prompts.ts      guardrails, mode frames, Biblical Wisdom frame
    intervention.ts pre-send checks + reset suggestions
    hints.ts        neutralized-hints generation
    demo.ts         keyless built-in demo coach
  routes/           profile, chat, ai, admin, export
client/src/
  screens/          Auth, RecoveryCode, Onboarding, Me, PreChat, Chat, SysMem,
                    Settings, Admin, Crisis
  components/       ui kit, Ember (signature mark), CoachChat, TabBar
scripts/
  smoke.mjs         end-to-end API test
  gen-icons.mjs     dependency-free PWA icon generator
```

## Roadmap (per spec §14)

- **Phase 2+** — optional per-user AI provider override; AI-assisted memory/topic
  summarization improvements; Android SMS bridge groundwork.
- **Phase 3** — Capacitor native iOS/Android, paid/scalable server + billing, federation.

## Screenshots

| | |
|---|---|
| ![Auth](docs/screenshots/01-auth.png) | ![Recovery](docs/screenshots/02-recovery.png) |
| ![Onboarding](docs/screenshots/04-onboarding-2.png) | ![Faith step](docs/screenshots/05-faith-step.png) |
| ![Intervention](docs/screenshots/09-intervention.png) | ![SysMem](docs/screenshots/07-sysmem.png) |

## License

Salve is source-available under the [Elastic License 2.0](LICENSE): you can self-host it,
modify it, and use it freely — including inside a business — but you may **not** offer Salve
to third parties as a hosted or managed service. Managed hosting is provided exclusively by
the Salve project (salvechat.com).

---

*Salve helps you communicate. It is not a substitute for professional therapy or emergency
help. If you're in crisis, use the resources on the Me tab.*
