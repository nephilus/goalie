---
name: verify-goalie
description: "Verify Goalie's real surface - web UI, HTTP endpoints (/health, /livez, /auth/*, /api/work*), and database-backed tests - on isolated synthetic instances; trusted stdio MCP is secondary."
---

# Verify Goalie

Goalie is a self-hosted team work application: a React Router web UI, loopback OIDC (Dex), PostgreSQL/pg0, HTTP endpoints, and a trusted stdio MCP server. This skill drives the real app and captures proof; it is not a substitute for the repository's tests.

Read [features/README.md](features/README.md) and the affected `features/*.md` before driving anything. Every feature file has Sub-features, How to get to it (user POV), Driving it with verify-goalie, and Gotchas.

## Launch

Preconditions: Node 24.14+, Bun 1.4.2+, curl, `ss`, ps, Podman, and the pinned `pg0` v0.15.2 binary on `PATH` (see `docs/development.md`). The helper checks all prerequisites and free ports before creating anything; it fails closed.

Use a fresh ignored instance and unused loopback ports. Never target `.local/dev`, ports `4310` (live app), `5558` (live Dex), `54329` (live database), `4320`, or `54339`; the helper refuses them.

```sh
bash .agents/skills/verify-goalie/scripts/verify-goalie.sh launch \
  --instance-dir .local/verify-goalie-demo \
  --app-port 4341 --dex-port 5568 --db-port 54341 \
  --variant demo
```

Accepted instance prefixes: `.local/verify-goalie-*`, `.local/workstream-acceptance-*` (for the workstream/view browser harnesses), and `.local/adr-ui-acceptance-*` (for the ADR browser harness). The helper:

1. Runs `bun run local:setup` for the isolated synthetic instance (admin/editor/viewer for `--variant demo`; admin only for `blank`) with matching app URL, loopback Dex issuer, and database port.
2. Starts loopback Dex from the pinned digest-pinned image and waits for OIDC discovery.
3. Starts `pg0` through `bun run db:start -- --instance-dir ... --name goalie-<slug>` and waits for `pg0 ready`.
4. Runs `scripts/migrate.ts`, then `scripts/seed-work.ts` for `demo`, with `env -i` and only that instance's `.env` file.
5. Starts the React Router development server on the explicit port and waits for `/health` `200 {"status":"ready"}`.

Expected success output ends with `PASS: launch ready` and the instance URL, private credentials path (not printed), and the exact `cleanup` command. If any step fails, the helper stops only the processes/container it started, retains logs under the instance directory, and exits nonzero.

Inside nono, `pg0` or Podman may be absent or denied. Record the exact denial as **NOT VERIFIED**; do not change the sandbox profile. For an owner-authorized running synthetic instance, run `doctor` and the read-only `drive health-auth` path below; never run authenticated or writing journeys against it.

## Doctor

Read-only preflight and health validation. It never prints secrets and never calls `/auth/login` (that route writes `pending_auth` rows and clears expired sessions).

```sh
bash .agents/skills/verify-goalie/scripts/verify-goalie.sh doctor \
  --base-url http://127.0.0.1:4341 \
  --instance-dir .local/verify-goalie-demo
```

The helper probes `/health`, `/livez`, `/`, `/api/work`, `/api/work/adrs`, and `POST /livez` (method guard, no database write). It checks readiness/aliveness JSON, the unauthenticated redirect, `401 unauthenticated` on APIs, security headers, and the `405 Allow: GET` method guard. With `--instance-dir`, it also verifies private permissions (`700` directory, `600` `.env` and `credentials.json`), owned PIDs (command lines contain the instance path), the owned Dex container if recorded, and Dex discovery readiness. It never reads or prints `.env` or `credentials.json` contents. A failure is a clear error and exit 1.

If direct loopback TCP is blocked by the sandbox, the helper retries read-only requests with the configured HTTP proxy and `--noproxy ''`; it never changes proxy settings or sandbox policy.

## Drive

Choose one or more feature files from `features/README.md`. Capture evidence outside the instance directory so cleanup cannot delete it.

Read-only mapped feature (safe for an owner-authorized synthetic live instance; here `health-auth`):

```sh
bash .agents/skills/verify-goalie/scripts/verify-goalie.sh drive \
  --base-url http://127.0.0.1:4341 \
  --feature health-auth \
  --out verification/artifacts/<date>-<slug>/skill-run
```

It writes raw headers, raw bodies, and a `summary.txt` with exact method/path/status for `GET /health` (before), `GET /livez`, `GET /` redirect, `GET /api/work` 401, `GET /api/work/adrs` 401, `POST /livez` 405, and `GET /health` (after); it asserts every expected result, compares the before/after health bodies, prints `PASS` lines, and exits 1 on any mismatch. It does not send cookies, credentials, or `/auth/login`.

Writing, database, and browser journeys: use a fresh isolated instance from Launch with a prefix accepted by the repository harnesses. The browser harnesses require an external Playwright module with Chrome; they reject live defaults, non-loopback origins, and non-synthetic identities. Run the exact commands in the relevant feature file (for example `tests/browser/workstream-browser.mjs` or `tests/browser/adr-browser.mjs`), copy its timestamped `browser-*` results outside the instance directory, then clean up. Never weaken a failing journey to make it pass; report it.

## Evidence

Evidence is raw command output, headers/bodies, screenshots, or test output, stored outside the isolated instance directory (for example `verification/artifacts/<date>-<slug>/`). Never include `.env`, credentials, cookies, tokens, or private paths from `.local/dev`. For every run record: branch/commit, instance path and ports, exact commands, exit codes, before/after observable state, cleanup output, and anything **NOT VERIFIED** with the exact command and output that blocked it.

Read-only proof against an existing synthetic instance is allowed only when explicitly authorized by the owner. It does not prove authenticated UI, database writes, OIDC login, or MCP. Do not claim those from a partial run.

## Cleanup

Stop and remove only what the helper launched:

```sh
bash .agents/skills/verify-goalie/scripts/verify-goalie.sh cleanup \
  --instance-dir .local/verify-goalie-demo
```

The helper refuses `.local/dev` and refuses to delete a directory that lacks its own `.verify-goalie-instance` marker (so manually prepared or live workspaces are never removed). It stops the owned app process tree, stops the owned `pg0` supervisor/database, removes the named Dex container, verifies no recorded listener remains, deletes only that instance directory, and prints `PASS: cleanup removed <instance>`. Evidence written outside the instance directory must survive; confirm with `test -f <evidence>` after cleanup. Before finishing, run `git status --short` and verify only intended files are present.

## Helpers

- `scripts/verify-goalie.sh launch` — fail-closed isolated instance launch (setup, Dex, pg0, migrate, seed, app; waits for readiness).
- `scripts/verify-goalie.sh doctor` — read-only preflight against a base URL and optional instance directory.
- `scripts/verify-goalie.sh drive --feature health-auth` — raw read-only HTTP evidence under an explicit `--out`.
- `scripts/verify-goalie.sh cleanup` — stops owned processes/container and removes the owned instance directory.
- Feature map: [features/README.md](features/README.md) with `features/auth-health.md`, `features/work-list-and-tasks.md`, `features/workstream-review.md`, `features/adrs-approvals-inbox.md`, and `features/goals-tags-people.md`.
