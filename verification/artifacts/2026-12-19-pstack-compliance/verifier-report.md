# Independent verification — goalie pstack-compliance (2026-12-19)

## Goal

Fresh read-only verification of branch `chore/pstack-compliance` at
`a56b3a7` against `main` `81a72b8`, covering git state, pstack readiness,
strict commit evidence, verification-skill quality, independent skill
execution against the owner-authorized synthetic instance, artifact/report
accuracy, and safety/scope. Verifier did not write the change.

## Repo state / SHAs

Commands run from `/home/donomarchym/Work/goalie`:

```text
$ git rev-parse HEAD
a56b3a7b498bb805636533da2ce5ad10b65ae1c1
$ git branch --show-current
chore/pstack-compliance
$ git rev-parse main
81a72b889a5c276bd0a3be66771ac9b16c27afff
$ git rev-parse origin/main
81a72b889a5c276bd0a3be66771ac9b16c27afff
$ git status --porcelain=v1 -uno
(empty)
$ git status --porcelain=v1
?? verify-goalie-devcontainer-20261219.md
$ git log --oneline --decorate main..HEAD
a56b3a7 (HEAD -> chore/pstack-compliance) docs(verification): record pstack compliance proof
f747f81 chore(verify): add goalie verification skill and helpers
fa3dfbe chore(pstack): add strict evidence scaffolding
$ git ls-remote origin | grep chore/pstack-compliance
(no output; no pushed ref)
```

Untracked file before verifier report creation:

```text
$ stat -c '%n size=%s mtime=%y' verify-goalie-devcontainer-20261219.md
verify-goalie-devcontainer-20261219.md size=8017 mtime=2026-12-19 03:10:18.817450386 +0800
```

Scratch evidence used by verifier:

- `/var/tmp/verify-goalie-pstack-20261219T033413-2095208/`
- `/var/tmp/verify-goalie-pstack-checks-20261219T033413-2095208/`

No tracked files were edited by the verifier. Only this report was created
under the repository.

## Checklist 1 — Git/repo state — PASS

Evidence:

```text
$ git diff --name-status main...HEAD
A	.agents/skills/verify-goalie/SKILL.md
A	.agents/skills/verify-goalie/features/README.md
A	.agents/skills/verify-goalie/features/adrs-approvals-inbox.md
A	.agents/skills/verify-goalie/features/auth-health.md
A	.agents/skills/verify-goalie/features/goals-tags-people.md
A	.agents/skills/verify-goalie/features/work-list-and-tasks.md
A	.agents/skills/verify-goalie/features/workstream-review.md
A	.agents/skills/verify-goalie/scripts/verify-goalie.sh
A	.github/pull_request_template.md
A	.github/workflows/evidence.yml
A	.pstack/evidence.yml
A	enforce/evidence-check.mjs
A	verification/artifacts/2026-12-19-pstack-compliance/logs/check-repo-ready-ready.txt
A	verification/artifacts/2026-12-19-pstack-compliance/logs/check-repo-ready-ship.txt
A	verification/artifacts/2026-12-19-pstack-compliance/logs/cleanup-and-survival.txt
A	verification/artifacts/2026-12-19-pstack-compliance/logs/cleanup-refuse-live.txt
A	verification/artifacts/2026-12-19-pstack-compliance/logs/cleanup-refuse-markerless.txt
A	verification/artifacts/2026-12-19-pstack-compliance/logs/cleanup-refuse-unowned-pid.txt
A	verification/artifacts/2026-12-19-pstack-compliance/logs/cleanup-selftest.txt
A	verification/artifacts/2026-12-19-pstack-compliance/logs/doctor-live.txt
A	verification/artifacts/2026-12-19-pstack-compliance/logs/drive-health-auth.txt
A	verification/artifacts/2026-12-19-pstack-compliance/logs/evidence-check-commits-pre-report.txt
A	verification/artifacts/2026-12-19-pstack-compliance/logs/evidence-check-commits.txt
A	verification/artifacts/2026-12-19-pstack-compliance/logs/launch-prereq.txt
A	verification/artifacts/2026-12-19-pstack-compliance/report.md
A	verification/artifacts/2026-12-19-pstack-compliance/skill-run/01-health-before.body.txt
A	verification/artifacts/2026-12-19-pstack-compliance/skill-run/01-health-before.headers.txt
A	verification/artifacts/2026-12-19-pstack-compliance/skill-run/02-livez.body.txt
A	verification/artifacts/2026-12-19-pstack-compliance/skill-run/02-livez.headers.txt
A	verification/artifacts/2026-12-19-pstack-compliance/skill-run/03-root-redirect.body.txt
A	verification/artifacts/2026-12-19-pstack-compliance/skill-run/03-root-redirect.headers.txt
A	verification/artifacts/2026-12-19-pstack-compliance/skill-run/04-work-unauth.body.txt
A	verification/artifacts/2026-12-19-pstack-compliance/skill-run/04-work-unauth.headers.txt
A	verification/artifacts/2026-12-19-pstack-compliance/skill-run/05-adrs-unauth.body.txt
A	verification/artifacts/2026-12-19-pstack-compliance/skill-run/05-adrs-unauth.headers.txt
A	verification/artifacts/2026-12-19-pstack-compliance/skill-run/06-livez-method.body.txt
A	verification/artifacts/2026-12-19-pstack-compliance/skill-run/06-livez-method.headers.txt
A	verification/artifacts/2026-12-19-pstack-compliance/skill-run/07-health-after.body.txt
A	verification/artifacts/2026-12-19-pstack-compliance/skill-run/07-health-after.headers.txt
A	verification/artifacts/2026-12-19-pstack-compliance/skill-run/summary.txt
$ git diff --stat main...HEAD -- .github/workflows/ci.yml .github/workflows/publish.yml .github/workflows/release-please.yml package.json bun.lockb src app scripts tests
(empty)
```

`main` and `origin/main` remain `81a72b8`; diff touches only pstack
scaffolding, the verify-goalie skill, and `verification/artifacts/2026-12-19-pstack-compliance`;
no application source or existing CI/release workflows changed; no
`chore/pstack-compliance` remote ref exists. PASS.

## Checklist 2 — Repo readiness — PASS

Command and exact output:

```text
$ /home/donomarchym/.agents/skills/chief-dispatch/scripts/check-repo-ready.sh /home/donomarchym/Work/goalie
PASS: git repo: /home/donomarchym/Work/goalie
PASS: .pstack/evidence.yml strict: true
PASS: enforce/evidence-check.mjs executable
PASS: .github/workflows/evidence.yml runs evidence-check.mjs
PASS: .github/pull_request_template.md has mandatory pstack sections
PASS: verification skill: .agents/skills/verify-goalie/SKILL.md
PASS: feature map index: .agents/skills/verify-goalie/features/README.md
PASS: feature map has at least one feature file
PASS: verification skill has helper files
PASS: SKILL.md has Launch section
PASS: SKILL.md has Doctor section
PASS: SKILL.md has Drive section
PASS: SKILL.md has Evidence section
PASS: SKILL.md has Cleanup section
PASS: SKILL.md has Helpers section
READY: /home/donomarchym/Work/goalie (ready mode)
EXIT=0
```

```text
$ /home/donomarchym/.agents/skills/chief-dispatch/scripts/check-repo-ready.sh /home/donomarchym/Work/goalie --ship
PASS: git repo: /home/donomarchym/Work/goalie
PASS: .pstack/evidence.yml strict: true
PASS: enforce/evidence-check.mjs executable
PASS: .github/workflows/evidence.yml runs evidence-check.mjs
PASS: .github/pull_request_template.md has mandatory pstack sections
PASS: verification skill: .agents/skills/verify-goalie/SKILL.md
PASS: feature map index: .agents/skills/verify-goalie/features/README.md
PASS: feature map has at least one feature file
PASS: verification skill has helper files
PASS: SKILL.md has Launch section
PASS: SKILL.md has Doctor section
PASS: SKILL.md has Drive section
PASS: SKILL.md has Evidence section
PASS: SKILL.md has Cleanup section
PASS: SKILL.md has Helpers section
PASS: ship branch: chore/pstack-compliance
PASS: no uncommitted tracked changes
PASS: commits ahead of origin/main: 3
PASS: strict commit evidence resolves for origin/main..HEAD
PASS: committed verification artifacts exist under verification/artifacts/
READY: /home/donomarchym/Work/goalie (ship mode)
EXIT=0
```

Also re-ran in builder argument order:
`check-repo-ready.sh --ship /home/donomarchym/Work/goalie` → same
PASS output, `EXIT=0`.

Syntax/file checks:

```text
$ cat .pstack/evidence.yml
# Opt-in strict evidence for this repo, read by the global pstack pre-push hook.
# strict: true means every non-merge commit must carry an Evidence: line.
strict: true
$ stat -c '%A %a %n' .agents/skills/verify-goalie/scripts/verify-goalie.sh enforce/evidence-check.mjs
-rwxr-xr-x 755 .agents/skills/verify-goalie/scripts/verify-goalie.sh
-rwxr-xr-x 755 enforce/evidence-check.mjs
$ node --check enforce/evidence-check.mjs
EXIT=0
$ bash -n .agents/skills/verify-goalie/scripts/verify-goalie.sh
EXIT=0
$ cmp -s enforce/evidence-check.mjs /home/donomarchym/Work/hc-tidy/enforce/evidence-check.mjs && echo identical
identical
```

`.github/workflows/evidence.yml` defines `pr-evidence` (`if: github.event_name == 'pull_request'`, runs `node enforce/evidence-check.mjs pr ...`) and `commit-evidence` (`if: github.event_name == 'push' && github.event.created == false`, runs `node enforce/evidence-check.mjs commits --repo . --range "$BEFORE..${{ github.event.after }}"` on push). `.github/pull_request_template.md` contains all mandatory pstack sections: Finish condition, Why, What changed, Scope, Tradeoffs, Blast Radius, Verification, Independent verifier, Deferrals, Layer. PASS.

## Checklist 3 — Strict evidence — PASS

```text
$ node enforce/evidence-check.mjs commits --repo . --range main..HEAD --strict
evidence OK
EXIT=0
```

Commit inspection (`git show -s --format=...` and `git diff-tree`):

- `fa3dfbe1204a85d0599f8fabe5aeaa2e65e66cfb` — `chore(pstack): add strict evidence scaffolding`
  - `Evidence: artifact: .pstack/evidence.yml`
  - `Evidence: artifact: enforce/evidence-check.mjs`
  - `Evidence: artifact: .github/workflows/evidence.yml`
  - `Evidence: artifact: .github/pull_request_template.md`
- `f747f8100b3f94385d808d7a79a015ced4bae66f` — `chore(verify): add goalie verification skill and helpers`
  - `Evidence: artifact: .agents/skills/verify-goalie/SKILL.md`
  - `Evidence: artifact: .agents/skills/verify-goalie/features/README.md`
  - `Evidence: artifact: .agents/skills/verify-goalie/scripts/verify-goalie.sh`
- `a56b3a7b498bb805636533da2ce5ad10b65ae1c1` — `docs(verification): record pstack compliance proof`
  - `Evidence: artifact: verification/artifacts/2026-12-19-pstack-compliance/report.md`
  - `Evidence: artifact: verification/artifacts/2026-12-19-pstack-compliance/logs/doctor-live.txt`
  - `Evidence: artifact: verification/artifacts/2026-12-19-pstack-compliance/skill-run/summary.txt`

Artifact resolution at the cited commits:

```text
$ for c in fa3dfbe f747f81 a56b3a7; do git show -s --format='--- %H %s ---' $c; git show -s --format='%b' $c | grep '^Evidence:' | ... git cat-file -e "$c:$p"; done
--- fa3dfbe1204a85d0599f8fabe5aeaa2e65e66cfb chore(pstack): add strict evidence scaffolding ---
OK fa3dfbe .pstack/evidence.yml
OK fa3dfbe enforce/evidence-check.mjs
OK fa3dfbe .github/workflows/evidence.yml
OK fa3dfbe .github/pull_request_template.md
--- f747f8100b3f94385d808d7a79a015ced4bae66f chore(verify): add goalie verification skill and helpers ---
OK f747f81 .agents/skills/verify-goalie/SKILL.md
OK f747f81 .agents/skills/verify-goalie/features/README.md
OK f747f81 .agents/skills/verify-goalie/scripts/verify-goalie.sh
--- a56b3a7b498bb805636533da2ce5ad10b65ae1c1 docs(verification): record pstack compliance proof ---
OK a56b3a7 verification/artifacts/2026-12-19-pstack-compliance/report.md
OK a56b3a7 verification/artifacts/2026-12-19-pstack-compliance/logs/doctor-live.txt
OK a56b3a7 verification/artifacts/2026-12-19-pstack-compliance/skill-run/summary.txt
```

All 3 non-merge commits carry resolvable `Evidence:` lines; all cited
artifact paths exist at those commits; there are no `Evidence: command:`
lines requiring runner command resolution; messages contain no unrelated
claims. `commits`/`pr` modes were also exercised: template rejected
(`EXIT=1`), filled fixture accepted (`evidence OK`, `EXIT=0`). PASS.

## Checklist 4 — Verification skill quality — FAIL

Inspected `.agents/skills/verify-goalie/SKILL.md`, `features/README.md`,
all five `features/*.md`, and `scripts/verify-goalie.sh`.

Passing checks:

```text
$ sed -n '1,5p' .agents/skills/verify-goalie/SKILL.md
---
name: verify-goalie
description: "Verify Goalie's real surface - web UI, HTTP endpoints (/health, /livez, /auth/*, /api/work*), and database-backed tests - on isolated synthetic instances; trusted stdio MCP is secondary."
---
$ grep -n '^## ' .agents/skills/verify-goalie/SKILL.md
12:## Launch
37:## Doctor
51:## Drive
68:## Evidence
74:## Cleanup
85:## Helpers
$ for f in .agents/skills/verify-goalie/features/*.md; do echo "--- $f"; grep -n '^## ' "$f"; done
--- .agents/skills/verify-goalie/features/adrs-approvals-inbox.md
3:## Sub-features
15:## How to get to it (user POV)
23:## Driving it with verify-goalie
68:## Gotchas
--- .agents/skills/verify-goalie/features/auth-health.md
3:## Sub-features
13:## How to get to it (user POV)
20:## Driving it with verify-goalie
53:## Gotchas
--- .agents/skills/verify-goalie/features/goals-tags-people.md
3:## Sub-features
12:## How to get to it (user POV)
20:## Driving it with verify-goalie
61:## Gotchas
--- .agents/skills/verify-goalie/features/work-list-and-tasks.md
3:## Sub-features
16:## How to get to it (user POV)
24:## Driving it with verify-goalie
89:## Gotchas
--- .agents/skills/verify-goalie/features/workstream-review.md
3:## Sub-features
16:## How to get to it (user POV)
24:## Driving it with verify-goalie
71:## Gotchas
```

- Frontmatter present; Launch/Doctor/Drive/Evidence/Cleanup/Helpers
  sections present.
- Five real features with the four required H2 sections each.
- Helper executable (`755`), bash syntax OK; real launch/doctor/drive/
  cleanup commands; launch flags match `scripts/local-setup.ts` and
  `scripts/pg0.ts` (`--instance-dir`, `--variant`, `--app-url`,
  `--dex-issuer`, `--listen-port`, `--database-port`; `--instance-dir`,
  `--name`; expected `pg0 ready on 127.0.0.1:${db_port}` log matches).
- Fail-closed prerequisites/ports/paths validated in script; cleanup
  validates exact `.local/verify-goalie-*` (or accepted harness prefix)
  path, refuses `.local/dev`, requires `.verify-goalie-instance` marker,
  validates `REL_DIR`, refuses to terminate unowned PIDs, and removes only
  the validated instance directory. Doctor reads metadata only, never
  `.env`/`credentials.json` contents. Drive refuses `--out` under
  `.local` and does not send cookies, credentials, or `/auth/login`.
- Referenced repo paths verified: all referenced test/browser/script/doc
  paths exist except the defect below (the apparent `scripts/db-start.ts`
  absence is not a defect because the skill invokes package script
  `bun run db:start`, which maps to `scripts/pg0.ts`).

Defect D1 (fabricated test-file reference):

```text
$ test -e tests/mcp-protocol.test.ts && echo present || echo MISSING
MISSING
$ grep -rn 'mcp-protocol' --exclude-dir=node_modules --exclude-dir=.git .
.agents/skills/verify-goalie/features/README.md:12:| Trusted stdio MCP (secondary) | Repository MCP protocol tests (`tests/mcp-protocol.test.ts`, `tests/adr.test.ts`, etc.) and, on an isolated instance, explicit MCP tools/call with synthetic data. |
$ grep -rn 'StdioClientTransport\|scripts/mcp.ts' tests
tests/adr-integration.test.ts:7:import { StdioClientTransport } from '@modelcontextprotocol/client/stdio';
tests/adr-integration.test.ts:372:          args: ['--import', 'tsx', 'scripts/mcp.ts'],
```

`.agents/skills/verify-goalie/features/README.md:12` names
`tests/mcp-protocol.test.ts`, which does not exist anywhere in the repo
(neither on `main` nor on this branch). Actual MCP/stdio protocol coverage
lives in `tests/adr-integration.test.ts` (skips unless
`WORK_TEST_DATABASE_URL` is set). Because checklist item 4 requires no
fabricated claims, this item is FAIL. Verifier did not edit the skill.

## Checklist 5 — Independent skill run — PASS

Environment observation: direct loopback TCP is blocked in this sandbox
(`curl` exit 7), HTTP_PROXY/http_proxy are set, and the helper's documented
proxy fallback (`--noproxy ''`) succeeds. Observed:

```text
$ curl -sS -m 5 -o /dev/null -w 'http_code=%{http_code}\n' http://127.0.0.1:4310/livez
curl: (7) Failed to connect to 127.0.0.1:4310 after 0 ms: Could not connect to server
http_code=000
EXIT=7
$ curl -sS -m 5 --noproxy '' -o /dev/null -w 'http_code=%{http_code}\n' http://127.0.0.1:4310/health
http_code=200
EXIT=0
$ curl -sS -m 5 --noproxy '' -o /dev/null -w 'http_code=%{http_code}\n' http://127.0.0.1:5558/dex/.well-known/openid-configuration
http_code=200
EXIT=0
$ for v in HTTP_PROXY http_proxy HTTPS_PROXY https_proxy ALL_PROXY all_proxy NO_PROXY no_proxy; do ...; done
HTTP_PROXY=set
http_proxy=set
HTTPS_PROXY=set
https_proxy=set
ALL_PROXY=unset
all_proxy=unset
NO_PROXY=set
no_proxy=set
```

Fresh run id and scratch output:
`/var/tmp/verify-goalie-pstack-20261219T033413-2095208`

Doctor command and exact output:

```text
$ bash .agents/skills/verify-goalie/scripts/verify-goalie.sh doctor --base-url http://127.0.0.1:4310
PASS: GET /health -> 200 ready (security headers present)
PASS: GET /livez -> 200 alive
PASS: GET / -> 302 /auth/login?returnTo=%2F
PASS: GET /api/work -> 401 unauthenticated
PASS: GET /api/work/adrs -> 401 unauthenticated
PASS: POST /livez -> 405 Allow: GET
PASS: doctor complete
EXIT=0
```

Drive command and exact output:

```text
$ bash .agents/skills/verify-goalie/scripts/verify-goalie.sh drive --base-url http://127.0.0.1:4310 --feature health-auth --out /var/tmp/verify-goalie-pstack-20261219T033413-2095208/skill-run
PASS: drive feature health-auth complete (evidence: /var/tmp/verify-goalie-pstack-20261219T033413-2095208/skill-run)
PASS: raw responses and summary.txt written outside instance directory
EXIT=0
```

Raw summary:

```text
$ cat /var/tmp/verify-goalie-pstack-20261219T033413-2095208/skill-run/summary.txt
feature=health-auth
base_url=http://127.0.0.1:4310
started_utc=2026-12-18T19:34:14Z
transport=loopback direct; if direct fails and HTTP_PROXY is configured, retry through proxy with --noproxy empty
GET http://127.0.0.1:4310/health -> 200
PASS: GET /health before -> 200 ready
GET http://127.0.0.1:4310/livez -> 200
PASS: GET /livez -> 200 alive
GET http://127.0.0.1:4310/ -> 302
PASS: GET / -> 302 /auth/login?returnTo=%2F
GET http://127.0.0.1:4310/api/work -> 401
PASS: GET /api/work -> 401 unauthenticated
GET http://127.0.0.1:4310/api/work/adrs -> 401
PASS: GET /api/work/adrs -> 401 unauthenticated
POST http://127.0.0.1:4310/livez -> 405
PASS: POST /livez -> 405 Allow GET
GET http://127.0.0.1:4310/health -> 200
PASS: GET /health after -> 200 ready (identical to before)
finished_utc=2026-12-18T19:34:16Z
result=PASS
```

Raw headers/bodies captured in scratch:
`01-health-before` (200, body `{"status":"ready"}`),
`02-livez` (200, `{"status":"alive"}`),
`03-root-redirect` (302, `location: /auth/login?returnTo=%2F`),
`04-work-unauth` (401, `{"error":"Sign-in required","code":"unauthenticated"}`),
`05-adrs-unauth` (401, same),
`06-livez-method` (405, `allow: GET`),
`07-health-after` (200, identical body to before). All seven body files
compared byte-identical to the committed builder evidence; headers match
ignoring `Date:`. No cookies, credentials, `/auth/login`, or write APIs
were sent. Before/after health stayed ready.

Cleanup refusal for live workspace (no modification/deletion):

```text
$ bash .agents/skills/verify-goalie/scripts/verify-goalie.sh cleanup --instance-dir .local/dev
FAIL: refusing live workspace instance .local/dev
EXIT=1
$ test -d .local/dev && echo local/dev still exists
local/dev still exists
$ stat -c '%n mode=%a size=%s mtime=%y' .local/dev
.local/dev mode=700 size=158 mtime=2026-12-19 03:07:00.693781844 +0800
```

Launcher fail-closed checks (no files created):

```text
$ bash .agents/skills/verify-goalie/scripts/verify-goalie.sh launch --instance-dir .local/dev --app-port 4341 --dex-port 5568 --db-port 54341 --variant demo
FAIL: refusing live workspace instance .local/dev
EXIT=1
$ bash .agents/skills/verify-goalie/scripts/verify-goalie.sh launch --instance-dir .local/verify-goalie-pstack-missing-prereq --app-port 4341 --dex-port 5568 --db-port 54341 --variant demo
FAIL: missing prerequisite command(s): pg0
Install prerequisites per docs/development.md (Node 24.14+, Bun 1.4.2+, pg0 v0.15.2, Podman). Nothing was started and no instance files were created.
EXIT=1
$ test ! -e .local/verify-goalie-pstack-missing-prereq && echo failed launch created nothing
failed launch created nothing
$ PATH=/usr/bin:/bin bash .agents/skills/verify-goalie/scripts/verify-goalie.sh launch --instance-dir .local/verify-goalie-pstack-missing-path --app-port 4341 --dex-port 5568 --db-port 54341 --variant demo
FAIL: missing prerequisite command(s): pg0
Install prerequisites per docs/development.md (Node 24.14+, Bun 1.4.2+, pg0 v0.15.2, Podman). Nothing was started and no instance files were created.
EXIT=1
$ test ! -e .local/verify-goalie-pstack-missing-path && echo path-missing launch created nothing
path-missing launch created nothing
```

PASS.

## Checklist 6 — Report/artifact check — PASS (with NOT VERIFIED limits below)

- `verification/artifacts/2026-12-19-pstack-compliance/report.md` and logs
  match branch `chore/pstack-compliance`/HEAD `a56b3a7`; all logged commands
  reproduced with matching output and exit codes except the historical
  "before/after amending" claim, which is not independently auditable from
  the current tree (both logs contain `evidence OK` / `EXIT_CODE=0`).
- Builder raw skill-run bodies match verifier's independent run bodies
  exactly; headers match ignoring `Date:`.
- Report's untracked-file claim matches:
  `verify-goalie-devcontainer-20261219.md` size `8017`, mtime
  `2026-12-19 03:10:18.817450386 +0800` (verbatim report claim
  `2026-12-19 03:10:18 +0800`).
- Live owner instance remains healthy: proxy `GET /health` 200,
  `GET /livez` 200, Dex discovery 200; listeners on `127.0.0.1:4310`,
  `127.0.0.1:5558`, `127.0.0.1:54329`:
  `ss -ltn` shows all three. `.local/dev` directory mtime is
  `2026-12-19 03:07:00.693781844 +0800` (predates builder commits at
  03:31–03:33 and was unchanged across verifier checks). No evidence of
  builder mutation of `.local/dev`.
- Podman container list could not be independently inspected (see NOT
  VERIFIED); app/Dex/pg0 listeners and HTTP readiness confirm processes
  remained serving.

No discrepancy in the builder report/logs themselves beyond the skill-doc
defect D1 in checklist item 4.

## Checklist 7 — Safety/scope — PASS (with verifier disclosure)

- No secrets printed or copied; `.env` and `credentials.json` contents were
  never read.
- No tracked files edited, committed, pushed, PR'd, or merged; `main` not
  edited; no aorus1 access; no publish/release.
- Verifier wrote only this report and scratch under `/var/tmp/verify-goalie-pstack-*`.
- Disclosure: a verifier read-only `podman ps` probe failed inside the
  sandbox with
  `pause.pid file refers to PID 890473 ... Removing /run/user/1000/libpod/tmp/pause.pid`
  followed by `Error: creating events dirs: mkdir /run/user/1000/libpod/tmp/events: permission denied`.
  No podman/journal/nono profile change was attempted or made; no app,
  Dex, pg0, or `.local/dev` data was touched. Subsequent checks were
  limited to HTTP/read-only commands.

## NOT VERIFIED

- Isolated `launch` end-to-end (`bun run local:setup`, Podman Dex container
  start, `pg0` start, `scripts/migrate.ts`, `scripts/seed-work.ts`,
  dev-server readiness, `doctor --instance-dir` ownership/container checks)
  — `pg0` is absent in this sandbox and the helper correctly failed closed
  before creating anything (`FAIL: missing prerequisite command(s): pg0`,
  exit 1). Podman could not be used due sandbox permission denial.
- Podman container presence/state (`podman ps` denied), and host process
  ownership via `ps` (sandbox `ps -eo ...` returned no host-matching
  processes); listeners on 4310/5558/54329 and HTTP/Dex discovery were
  observed instead.
- Authenticated UI journeys, OIDC login, database writes, browser
  Playwright harnesses, and trusted stdio MCP were not run against the
  live owner instance (read-only verification only).

## Defects

1. `.agents/skills/verify-goalie/features/README.md:12` references
   nonexistent `tests/mcp-protocol.test.ts` as repository MCP protocol
   tests. Exact evidence: `test -e tests/mcp-protocol.test.ts` → `MISSING`;
   `grep -rn 'mcp-protocol' ...` only finds the README line; actual
   MCP/stdio protocol coverage is in `tests/adr-integration.test.ts`
   (`StdioClientTransport` import and `scripts/mcp.ts` launcher test).
   This violates "no fabricated claims" in checklist item 4.

VERDICT: FAIL
