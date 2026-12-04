# Goalie architecture and trust-boundary summary (run-1)

## 1. Product, principals, authority, protected resources

Self-hosted single-workspace team work tracker with an ADR approval workflow. One web app (React Router 8 SSR + JSON API) and one private stdio MCP server share the same PostgreSQL-backed services. Source: `README.md`, `PRODUCT.md`, `DESIGN.md`.

Principals (all re-read from `people` per request/call; `app/server/work.server.ts:21-26,477`):
- **Anonymous**: OIDC login start/callback, `GET /health`, `/livez`; everything else 401/redirect.
- **Viewer**: full workspace snapshot read (all items, updates, ADRs incl. drafts, people emails/roles, audit rows, assessment records), own stars, own notification read state; cannot write shared state or be an ADR approver.
- **Editor**: all shared work writes (goals, workstreams, items, tags via lead/admin rules, typed updates), ADR create/update/submit, approval only as nominee, may *record* approvals for plain-name approvers.
- **Administrator**: person CRUD, workstream lead change, common tags, last-admin/self-delete guards.
- **MCP-configured principal**: `GOALIE_MCP_PERSON_ID` env pinned, fail-closed (`app/mcp/server.ts:75-92`, `scripts/mcp.ts`); OS-user trust boundary.
- **OpenJev model provider**: server-side egress, read-only suggestions; model output never mutates state.

Protected resources: workspace work state (revision-checked), ADR decisions and their approval attribution, private stars/notifications, people identities/emails, session and CSRF credentials, OIDC client secret, OpenJev API key, deployment configuration.

## 2. Comparable baseline

OIDC relying party on `openid-client` 6.8.8 (code+PKCE, state, nonce, `email_verified`); reference IdPs Dex (dev) and ZITADEL (prod, `docs/shared-auth.md`). MCP stdio per `@modelcontextprotocol/*` 2.1.0. No comparable issue-tracker product is source-visible. The OIDC/MCP comparables' accepted trade-offs (IdP-owned identity, OS-user-owned MCP peer) calibrate severity: defects in RP-side binding are real findings; IdP claim policy is not the app's.

## 3. Stack, deployment, offline execution limits

TypeScript, Node ≥24.14, Bun 1.4.2, Zod, `pg`, React 19. Production: digest-pinned DHI Bun image, UID 65532, `@react-router/serve` `build/server/index.js`, `NODE_ENV=production` (`Dockerfile`); Helm chart with hardened pod defaults, ingress/NetworkPolicy off by default (`charts/goalie/`). Migration is an explicit operator step (`app/server/db.server.ts:43-65`).

Sandbox facts for this run (parent-probed): `unshare -Urnm` netns with lo-only, bind+remount,ro works, `prlimit`+`timeout` work, `env -i` works. Each hunter got a wrapper `agents/<id>/run.sh` that runs one shell string inside that sandbox (target + node_modules + node + pg0 read-only, scratch `/rw` writable, low CPU/RSS/PID/fsize caps). Feasible offline checks: 16 pure `node --import tsx --test` files, loopback `ai`/`work-assessment` fixtures, dummy-`DATABASE_URL` `auth-cookies`/`work-assist` tests, and DB-integration tests via the local pg0 binary inside the netns (`WORK_TEST_DATABASE_URL` disposable-schema pattern). Blocked: OIDC Dex flows, browser harnesses, image/CI scripts, anything needing network.

## 4. Entry surfaces and source-to-sink paths

- HTTP document `GET /` (`app/routes/work.tsx:37-45`); JSON API `GET/POST /api/work*` (`app/routes/work-api.ts:69-140`); auth `GET /auth/login|callback`, `POST /auth/logout` (`app/routes/auth.ts`); unauthenticated `GET /health|livez`.
- Body: `content-length` pre-check + streaming cap (`MAX_REQUEST_BODY_BYTES`, default 2 MB) then `JSON.parse` (`work-api.ts:50-68`); queries: allowlisted params, strict Zod, single-decode path ids (`work-api.ts:14-43`).
- MCP: 39 tools over stdio JSON-RPC (`app/mcp/server.ts:236-475`); same services as HTTP; MCP pre-checks revision, `executeWork` re-checks under `FOR UPDATE` (`work.server.ts:474-489`).
- Operator CLIs: `scripts/mcp.ts`, `migrate-oidc.ts` (mapping file with `O_NOFOLLOW`/mode/owner/size/re-stat checks, `app/server/oidc-migration.server.ts:40-99`), `local-setup.ts`, seeds (loopback/non-prod gated), release scripts (network-prohibited).
- Model path: `work-assist.server.ts` (key file 0600, exact trusted origin, 64 KiB/1 MiB caps, strict response validation) and `work-assessment.server.ts` (stored global records).
- Sinks: SQL (`$n` params everywhere; identifier interpolation only from literal table names, `work.server.ts:99,111`; ADR filter fragments built by `bind()`, `adr.server.ts:159-171`), React render (one `dangerouslySetInnerHTML` of a nonce'd constant, `app/root.tsx:31`), `href={adr.documentUrl}` gated `^https?://` + `rel=noreferrer`, redirects (`safeReturnTo` same-origin, `auth.server.ts:125-136`), logs (error names only), localStorage (theme/UI only).

## 5. Trust boundaries and strongest source-visible controls

1. **Anonymous → session**: OIDC code+PKCE with state cookie + single-use `pending_auth`, `iss`/`sub`/`email_verified` checks, sha256-hashed session/CSRF, host-scoped cookie names, 8 h expiry (`auth.server.ts:157-204`).
2. **Browser → state change**: `Origin === APP_URL.origin` + double-submit token + DB `csrf_hash` re-check (`auth.server.ts:102-109`).
3. **Viewer/Editor/Admin → shared state**: role asserts + workspace revision lock + audit insert (`work.server.ts:199-243,474-489`); ADR nominee-only approval, content/identity change resets approval (`adr.server.ts:95-122`).
4. **MCP peer → principal**: env-pinned person, per-call re-read, same service checks.
5. **Model → state**: strict response shape; suggestions never persisted without explicit user apply.
6. **App → provider**: exact-origin HTTPS or loopback HTTP with port, `redirect:'error'`, 0600 key file.
7. **Operator file inputs**: no-follow/owner/mode/size/re-stat (`oidc-migration.server.ts:40-61`).

## 6. Starting paths

`app/routes/`, `app/server/`, `app/mcp/`, `app/shared/`, `app/components/`, `app/root.tsx`, `app/entry.server.tsx`, `migrations/`, `scripts/`, `tests/`, `charts/`, `.github/workflows/`, `Dockerfile`, `.dockerignore`, `package.json`, `bun.lock`, `docs/`.

## 7. Prior coverage

No prior run exists for this repo (`~/security-audit-skill/goalie/` empty before this run). This ledger seeds all units as `new`; no carried confirmations, no changed-source revalidations, no suppression list.

## 8. Companion selection

- `WEB-PROTOCOL-AND-AUTH.md`: OIDC RP callback/session/cookie paths and browser CSRF are source-visible (units on `auth.server.ts`, `work-api.ts`).
- `PROTOCOLS-RPC-AND-MESSAGING.md`: stdio MCP JSON-RPC dispatcher with env-pinned principal (`app/mcp/server.ts`).
- `AI-AND-LLM.md`: OpenJev prompt assembly, suggestion/assessment outputs, MCP tool surface (`work-assist.server.ts`, `work-assessment.server.ts`).
- `DATA-ISOLATION-AND-LIFECYCLE.md`: single-workspace shared store with derived copies (blocker mirror, assignee snapshots, notifications, global assessment records) and all-authenticated reads.
- `CLIENT-SIDE.md`: browser rendering of stored text, `documentUrl` href, localStorage (`app/components/`, `root.tsx`).
- `RESOURCE-EXHAUSTION-AND-AVAILABILITY.md`: unauthenticated `/health`, unpaginated snapshot, in-memory MCP paging, JSON body handling.
- `SUPPLY-CHAIN-AND-RELEASE.md`: Dockerfile/.dockerignore build context, CI trusted gate, publish/promotion guards.
- `CLOUD-AND-DEPLOYMENT.md`: Helm chart defaults and deployment-dependent controls (largely needs_validation).
- `DESKTOP-MOBILE-AND-LOCAL-IPC.md`: operator CLI local-file/TOCTOU boundary for the OIDC migration tool only.
- `MEMORY-SAFETY-AND-BINARY.md`: excluded — no native/binary target code.
