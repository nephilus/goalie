# Goalie verification feature map

This map is the index for driving Goalie as a user. Read this file, then the affected feature file, before running anything. Every feature file uses the same sections: Sub-features, How to get to it (user POV), Driving it with verify-goalie, Gotchas.

## Surfaces

| Surface | What counts as proof |
| --- | --- |
| Web UI | Authenticated browser session on an isolated synthetic instance; observable page/state change; screenshot or harness output. |
| HTTP endpoints | Real request/response (method, path, status, headers/body) against an explicit loopback origin. |
| Database-backed behavior | Repository tests against a disposable PostgreSQL database, plus authenticated user path where applicable. |
| Trusted stdio MCP (secondary) | Repository MCP/stdio coverage in `tests/adr-integration.test.ts` (launches `scripts/mcp.ts` over `StdioClientTransport`, gated on `WORK_TEST_DATABASE_URL`) plus `tests/adr.test.ts`, and, on an isolated instance, explicit MCP tools/call with synthetic data. |

The web UI + HTTP endpoints + database-backed tests are the primary surface. MCP is secondary and is not a substitute for user-facing verification.

## Baseline preconditions

1. Work from the repository root with Node 24.14+ and Bun 1.4.2+.
2. For anything that authenticates, writes, or touches the database, launch a fresh ignored isolated instance with the helper:

   ```sh
   bash .agents/skills/verify-goalie/scripts/verify-goalie.sh launch \
     --instance-dir .local/verify-goalie-demo \
     --app-port 4341 --dex-port 5568 --db-port 54341 --variant demo
   ```

   Allowed isolated prefixes: `.local/verify-goalie-*`, `.local/workstream-acceptance-*`, `.local/adr-ui-acceptance-*`. The helper rejects `.local/dev` and live ports `4310`, `5558`, `54329`, `4320`, `54339`.
3. Run the doctor before driving: `bash .agents/skills/verify-goalie/scripts/verify-goalie.sh doctor --base-url http://127.0.0.1:<port> [--instance-dir <instance>]`. It must exit 0.
4. Never print, paste, or commit `.env`, `credentials.json`, cookies, or tokens. Synthetic demo identities are read privately from `<instance>/credentials.json`; do not echo passwords.
5. For the owner-authorized running synthetic instance only, read-only `doctor` and `drive --feature health-auth` are allowed. Never call `/auth/login` (it writes `pending_auth`), sign in, post, or run browser acceptance against it.
6. Inside nono, Podman or `pg0` can be denied. Record exact denials as **NOT VERIFIED**; do not change sandbox policy. The helper retries loopback HTTP through the configured proxy when direct TCP is blocked.

## Driving conventions

- **Real OIDC login:** open `/auth/login`, fill `input[name="login"]` with the synthetic email, `input[name="password"]`, click `button[type="submit"]`, and wait for `http://127.0.0.1:<port>/`. Cookie names are host-scoped and origin-hashed, so co-hosted instances stay independent.
- **CSRF and revisions:** every write through `/api/work*` requires a session, `Origin` matching the instance origin, `X-CSRF-Token`, and `expectedRevision`. On `409 revision_conflict`, refresh and review; never blindly retry with a stale revision.
- **Browser harnesses:** the optional repository harnesses require an external Playwright module with Chrome and reject live defaults, non-loopback origins, and non-`@example.test` identities. Run them against a helper-launched instance with the required prefix. Their `browser-*` results live inside the instance directory; copy them to `verification/artifacts/...` before cleanup.
- **Helper tests are not browser proof.** State which surface produced the evidence.

## Proof and skipped paths

Keep raw command output, HTTP headers/bodies, screenshots, or test TAP lines under `verification/artifacts/<date>-<slug>/` (outside `.local` and `/tmp`). If a path cannot run, state the exact command, exit code/output, and `NOT VERIFIED`. Do not weaken a journey, substitute a fixture for the real UI, or call a helper test an authenticated user journey.

## Features

- [Auth, sign-in boundary, readiness, and liveness](auth-health.md) — `/health`, `/livez`, unauthenticated redirect/401/405 guards, real Dex login on an isolated instance; read-only `drive health-auth` proves the unauthenticated surface.
- [Work list and tasks](work-list-and-tasks.md) — All work / My work, search and filters, sorting, hide completed, task create/edit, subtask hierarchy, status changes, blockers, notes, stars, and updates timeline.
- [Workstream review](workstream-review.md) — Workstreams directory, Attention vs All tasks, rolling review counts, task/subtask grouping, search/filter/sort, retention, Start page and Layout policies.
- [ADRs, approvals, and inbox](adrs-approvals-inbox.md) — ADR registry/authoring/history, requester/approver workflow, recorded vs verified approvals, notifications inbox, timeline ADR events, mention selection.
- [Goals, shared tags, and People](goals-tags-people.md) — Manage destinations for goals, shared tag vocabulary, and people/access roles (admin/editor/viewer) with role-based affordances.

## Pure helper checks (no database)

The workstream review and list-display rules can be checked without a database or browser:

```sh
node --import tsx --test tests/workstream-view.test.ts \
  tests/work-list-view.test.ts tests/work-display.test.ts \
  tests/work-assessment-display.test.ts
```

These do not establish browser behavior, authenticated mutation, or responsive layout. See `docs/development.md` for the full disposable-PostgreSQL test setup.
