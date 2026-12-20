# Kallo

**Open-source WebRTC Cloud PBX & AI-powered Virtual Call Center.**

![Go](https://img.shields.io/badge/Go-1.23-00ADD8?logo=go) ![Vue 3](https://img.shields.io/badge/Vue-3.5-4FC08D?logo=vuedotjs) ![Asterisk](https://img.shields.io/badge/Asterisk-22-F68F1E) ![Docker](https://img.shields.io/badge/Docker-Compose-2496ED?logo=docker) ![PRs Welcome](https://img.shields.io/badge/PRs-welcome-brightgreen)

Kallo is a self-hosted virtual call center. Asterisk handles the calls, a Go backend manages them, and a one-file Web Component SDK puts a softphone into any website or CRM. When a call ends, an AI pipeline transcribes the recording and scores the conversation.

## Key Features

| Group | Highlights |
|---|---|
| **Telephony Core** | PJSIP/WebRTC extensions, IVR, queues, ring groups (ring-all/hunt), split-channel MixMonitor recording, business hours + voicemail, blacklist, missed-call callbacks, ChanSpy listen/whisper, SIP trunk/DID routing, per-tenant dialplan isolation |
| **WebRTC & SDK** | `voice-sdk.iife.js` (SIP.js) + `<voice-widget>` Shadow-DOM component, short-lived voice tokens, hold/mute/DTMF/blind transfer, auto-reconnect, mic preflight, ICE/TURN diagnostics |
| **Admin Dashboard** | Vue 3 + Pinia + Tailwind: extensions, queues, agents, IVR, call history with recording player, realtime board, stats & queue SLA |
| **AI Post-call Analytics** | Groq Whisper STT (`whisper-large-v3-turbo`), two-channel diarization, LLM summary/sentiment/score, re-analyze API |
| **Integration** | Tenant API keys, HMAC-signed webhooks with persistent retry queue, signed recording URLs, CDR reconciliation |

## Architecture

```mermaid
flowchart LR
  subgraph Client
    SDK["voice-sdk.iife.js / &lt;voice-widget&gt;"]
    DSH["Vue 3 Dashboard"]
  end
  subgraph Backend["Go Backend"]
    API["REST API + WebSocket hub"]
    AMI["AMI client + call tracker"]
    AIW["AI worker (in-process queue)"]
  end
  SDK -- "SIP over WSS + SRTP" --> AST["Asterisk 22 (PJSIP)"]
  SDK -. "STUN/TURN" .-> TURN["Coturn"]
  SDK -- "voice-token" --> API
  DSH -- "REST / WS" --> API
  AMI <-- "AMI :5038" --> AST
  API --> PG[("PostgreSQL")]
  API --> RD[("Redis: presence")]
  AMI --> AIW
  AIW --> STT["Groq Whisper STT"]
  AIW --> LLM["LLM (OpenAI-compatible)"]
```

## Tech Stack

| Layer | Technology | Role |
|---|---|---|
| Telephony | Asterisk 22 (PJSIP), Coturn | Call control, WebRTC media, NAT traversal |
| Backend | Go 1.23, `pgx` v5, stdlib `net/http` | REST, WebSocket, AMI, provisioning, AI pipeline |
| Data | PostgreSQL, Redis | CDR/config storage, agent presence |
| Frontend | Vue 3, Pinia, Tailwind, Vite | Dashboard and SDK widget |
| SDK | SIP.js 0.21, IIFE bundle | Embeddable softphone |
| AI | Groq Whisper, OpenAI-compatible LLM | Transcription and call analysis |
| Ops | Docker Compose, Caddy (`prod` profile), fail2ban | Deployment, TLS, SIP brute-force protection |

## Project Structure

```text
backend/            Go API (cmd/api, internal/{ami,httpapi,realtime,ai,webhook,tenancy,...}, migrations)
packages/dashboard  Vue 3 admin dashboard (served on :5173)
packages/sdk        VoiceSDK + <voice-widget>, builds dist/voice-sdk.iife.js
contracts/          openapi.yaml, events.schema.json, sdk.d.ts (source of truth; `make gen`)
infra/              asterisk/, coturn/, caddy/, fail2ban/, backup/ configs
scripts/            secrets/extension generators and verify-* regression scripts
docs/               architecture and operations guides
testdata/           recorded AMI event fixtures
```

## Quick Start

**Prerequisites:** Docker with Compose v2, `make` (Windows: `mingw32-make`), Git Bash on Windows. Node 20+ only for building the SDK or running `scripts/*.mjs`.

```bash
git clone https://github.com/phucnad9121/Kallo.git && cd Kallo
cp .env.example .env
make up                  # generates secrets + dev extensions 101/102, then starts the stack
docker compose ps        # all services should be healthy
curl http://127.0.0.1:8081/ready
```

- Dashboard: <http://localhost:5173>. Sign in as `ADMIN_EMAIL` with the generated `ADMIN_PASSWORD` from `.env`.
- After pulling new code, rebuild images: `docker compose up -d --build`.
- Useful targets: `make logs`, `make cli`, `make reload`, `make smoke`, `make verify LAYER="docs infra"`, `make backup`.

| Variable | Purpose | Example / default |
|---|---|---|
| `POSTGRES_PASSWORD`, `REDIS_PASSWORD`, `AMI_SECRET`, `JWT_SECRET`, `TURN_PASSWORD` | Service secrets (filled by `make secrets`) | random |
| `ADMIN_EMAIL` / `ADMIN_PASSWORD` | Seeded dashboard admin (password ≥ 12 chars) | `admin@example.com` |
| `SIP_DOMAIN_SUFFIX` | Per-tenant SIP domain suffix | `kallo.local` |
| `VOICE_WS_URL`, `VOICE_TOKEN_TTL` | SIP WebSocket and voice-token lifetime returned to the SDK | `ws://localhost:8088/ws`, `1h` |
| `TURN_EXTERNAL_IP`, `TURN_URLS`, `ASTERISK_PUBLIC_IP` | NAT/TURN settings for remote devices | empty in dev |
| `PUBLIC_BASE_URL`, `RECORDING_URL_TTL` | Base and TTL for signed recording URLs | `http://localhost:8081`, `1h` |
| `GROQ_API_KEY`, `LLM_BASE_URL`, `LLM_API_KEY`, `LLM_MODEL` | AI pipeline (disabled when empty) | `llama-3.3-70b-versatile` |
| `KALLO_DOMAIN`, `ACME_EMAIL` | Caddy TLS for `--profile prod` | `localhost` |
| `BACKUP_HOUR`, `BACKUP_KEEP`, `RECORDING_RETENTION_DAYS` | Backup schedule and retention | `2`, `7`, `0` (keep) |

Internal service ports bind to `127.0.0.1` only in development.

## Embeddable Voice SDK

```html
<meta charset="utf-8">
<voice-widget token-url="https://your-host/api/v1/voice-token" token="USER_JWT"></voice-widget>
<script src="voice-sdk.iife.js"></script>
<script>
  // Or drive it from code:
  const { VoiceSDK } = window.KalloVoiceSDK;
  const sdk = new VoiceSDK({
    tokenProvider: () => fetch('/api/v1/voice-token', { method: 'POST',
      headers: { Authorization: `Bearer ${jwt}` } }).then((r) => r.json()),
  });
  sdk.on('incomingCall', () => sdk.answer());
  await sdk.register();
  await sdk.call('102');
</script>
```

Build with `cd packages/sdk && npm install && npm run build`. Full API, events and error codes: [packages/sdk/README.md](packages/sdk/README.md).

## API & Real-time Overview

| Area | Endpoints (prefix `/api/v1`) |
|---|---|
| Auth & health | `POST /auth/login`, `GET /health`, `GET /ready` |
| PBX resources | `/extensions`, `/queues`, `/agents`, `/blacklist`, `/pbx/{trunks,dids,routes,ring-groups,greeting,business-hours}`, `/tenants` |
| Calls & stats | `/calls`, `/calls/{id}/recording`, `/calls/{id}/insight`, `/calls/chanspy`, `/callbacks`, `/stats/{daily,agents,sla}` |
| Voice | `POST /voice-token` |
| Integration (API key) | `/integration/{verify,api-keys,webhooks,extensions}`, `/calls/lookup`, signed `/recordings/{id}` |

- WebSocket `GET /ws` (JWT, tenant rooms) pushes `call.ringing`, `call.answered`, `call.ended`, `call.ai_done`, `agent.status`.
- Schemas: [contracts/openapi.yaml](contracts/openapi.yaml), [contracts/events.schema.json](contracts/events.schema.json).

## Contributing

1. Fork, then branch from `dev`: `git checkout -b feat/<topic> origin/dev`.
2. Use one-line Conventional Commits (`feat(scope): ...`). Run `make verify` and `make docs-lint`.
3. Open the PR against **`dev`**. Use PJSIP only (no `chan_sip`); never copy AGPL code.

## License

See the repository license file (to be added).
