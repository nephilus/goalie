# Independent re-verification r2 — goalie `chore/pstack-compliance`

Date: 2026-12-19
Verifier: fresh independent read-only verifier (did not write the branch)
Scope: branch `chore/pstack-compliance` at HEAD `aea78947a4ea77eb8d445fa582faaf552490e7af`

## Goal

Fresh independent READ-ONLY re-verification of Goalie pstack compliance on
`chore/pstack-compliance` (4 commits on `main` `81a72b889a5c276bd0a3be66771ac9b16c27afff`:
`fa3dfbe`, `f747f81`, `a56b3a7`, `aea7894`). Prior verifier t104 returned FAIL
for one defect: `.agents/skills/verify-goalie/features/README.md:12` cited
nonexistent `tests/mcp-protocol.test.ts`. Commit `aea7894` is docs-only:
updates that line to cite `tests/adr-integration.test.ts` and
`tests/adr.test.ts`, and adds a `Verifier defect fix` note to the builder
report. Finish condition: this report ends with exact `VERDICT: PASS` or
`VERDICT: FAIL`.

Scratch used: `/var/tmp/verify-goalie-pstack-r2-Ao1qfb/` (outside repo).

## Repo state and SHAs

```text
$ cd /home/donomarchym/Work/goalie
$ git status --short --branch
## chore/pstack-compliance
?? verify-goalie-devcontainer-20261219.md
?? verify-goalie-pstack-20261219.md
$ git rev-parse HEAD
aea78947a4ea77eb8d445fa582faaf552490e7af
$ git rev-parse main origin/main
81a72b889a5c276bd0a3be66771ac9b16c27afff
81a72b889a5c276bd0a3be66771ac9b16c27afff
$ git log --oneline main..HEAD
aea7894 (HEAD -> chore/pstack-compliance) docs(verify): correct MCP test reference
a56b3a7 docs(verification): record pstack compliance proof
f747f81 chore(verify): add goalie verification skill and helpers
fa3dfbe chore(pstack): add strict evidence scaffolding
$ git ls-remote --heads origin | grep -E 'chore/pstack-compliance|refs/heads/main'
81a72b889a5c276bd0a3be66771ac9b16c27afff	refs/heads/main
```

No `refs/heads/chore/pstack-compliance` on origin (no pushed branch ref).

## 1. Git/repo state — PASS

- Branch `chore/pstack-compliance` at HEAD `aea78947a4ea77eb8d445fa582faaf552490e7af`.
- `main` and `origin/main` both still `81a72b889a5c276bd0a3be66771ac9b16c27afff`.
- Tracked tree clean (`git status --short --branch` shows only the two
  pre-existing untracked verifier/report files before this report was written).
- `git diff --name-status main...HEAD` touches only:
  `.pstack/evidence.yml`, `enforce/evidence-check.mjs`,
  `.github/workflows/evidence.yml`, `.github/pull_request_template.md`,
  `.agents/skills/verify-goalie/**`,
  `verification/artifacts/2026-12-19-pstack-compliance/**` (40 files, all `A`).
  No app source, existing `ci.yml`, `publish.yml`, or `release-please.yml`
  changed (`git ls-files -s` still tracks those pre-existing workflows
  unchanged).
- `git diff a56b3a7..HEAD` contains only two files: the one-line README line 12
  replacement (removing `tests/mcp-protocol.test.ts`, citing
  `tests/adr-integration.test.ts` + `tests/adr.test.ts`) and the appended
  `## Verifier defect fix` section in `report.md`.
- No pushed branch ref (`git ls-remote --heads origin` only shows `main`,
  `feat/personal-ai-controls`, and the release-please branch).

## 2. Repo readiness — PASS

```text
$ bash /home/donomarchym/.agents/skills/chief-dispatch/scripts/check-repo-ready.sh /home/donomarchym/Work/goalie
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
exit=0

$ bash /home/donomarchym/.agents/skills/chief-dispatch/scripts/check-repo-ready.sh /home/donomarchym/Work/goalie --ship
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
PASS: commits ahead of origin/main: 4
PASS: strict commit evidence resolves for origin/main..HEAD
PASS: committed verification artifacts exist under verification/artifacts/
READY: /home/donomarchym/Work/goalie (ship mode)
exit=0
```

Mandatory files and modes (`git ls-files -s` / `stat -c '%a %n'`):

```text
644 .pstack/evidence.yml          (strict: true)
755 enforce/evidence-check.mjs
644 .github/workflows/evidence.yml
644 .github/pull_request_template.md
644 .agents/skills/verify-goalie/SKILL.md
755 .agents/skills/verify-goalie/scripts/verify-goalie.sh
```

Workflow `.github/workflows/evidence.yml` triggers on `pull_request`
(`opened, edited, synchronize, reopened`) and `push`; `pr-evidence` job runs
`node enforce/evidence-check.mjs pr --repo "$GITHUB_WORKSPACE" --body ...`,
`commit-evidence` job runs on `push && github.event.created == false` and
runs `node enforce/evidence-check.mjs commits --repo . --range "$BEFORE..$AFTER"`
(skips new-branch all-zero range). PR template contains Finish condition, Why,
What changed, Scope, Tradeoffs, Blast Radius, Verification, Independent
verifier, Deferrals, Layer.

## 3. Strict evidence — PASS

```text
$ node enforce/evidence-check.mjs commits --repo . --range main..HEAD --strict
evidence OK
exit=0
```

Every `Evidence: artifact:` path resolves at its commit (`git cat-file -e <sha>:<path>`):

| Commit | Evidence artifact(s) at that commit | Result |
| --- | --- | --- |
| `fa3dfbe` | `.pstack/evidence.yml`, `enforce/evidence-check.mjs`, `.github/workflows/evidence.yml`, `.github/pull_request_template.md` | all OK |
| `f747f81` | `.agents/skills/verify-goalie/SKILL.md`, `.agents/skills/verify-goalie/features/README.md`, `.agents/skills/verify-goalie/scripts/verify-goalie.sh` | all OK |
| `a56b3a7` | `verification/artifacts/2026-12-19-pstack-compliance/report.md`, `.../logs/doctor-live.txt`, `.../skill-run/summary.txt` | all OK |
| `aea7894` | `.agents/skills/verify-goalie/features/README.md`, `verification/artifacts/2026-12-19-pstack-compliance/report.md` | all OK |

All 4 commit messages were inspected (`git show -s --format=fuller`): each uses
a valid conventional type (`chore(pstack)`, `chore(verify)`, `docs(verification)`,
`docs(verify)`) and carries resolvable `Evidence:` lines. Commit message claims
match the diffs (scaffolding added; skill/helper added; proof artifacts added;
README MCP test reference corrected). No fabricated artifact claims found.

## 4. Verification skill quality and D1 defect closure — PASS

Former D1 defect fixed:

```text
$ git grep -n "mcp-protocol" -- .
(no matches, exit=1)
$ sed -n '12p' .agents/skills/verify-goalie/features/README.md
| Trusted stdio MCP (secondary) | Repository MCP/stdio coverage in `tests/adr-integration.test.ts` (launches `scripts/mcp.ts` over `StdioClientTransport`, gated on `WORK_TEST_DATABASE_URL`) plus `tests/adr.test.ts`, and, on an isolated instance, explicit MCP tools/call with synthetic data. |
```

Cited test files exist and actually contain the claimed coverage:

```text
EXISTS tests/adr-integration.test.ts
$ grep -nE "StdioClientTransport|scripts/mcp\.ts|WORK_TEST_DATABASE_URL|mcp" tests/adr-integration.test.ts
7:import { StdioClientTransport } from '@modelcontextprotocol/client/stdio';
29:test('ADR MCP lifecycle, authorization, immutable history, private notifications and work compatibility', { skip: !process.env.WORK_TEST_DATABASE_URL }, async t => {
30:  const url = new URL(process.env.WORK_TEST_DATABASE_URL!);
38:  const { createWorkMcpServer } = await import('../app/mcp/server');
94:      const documentation = readFileSync(new URL('../docs/mcp.md', import.meta.url), 'utf8');
370:        await client.connect(new StdioClientTransport({
372:          args: ['--import', 'tsx', 'scripts/mcp.ts'],
EXISTS tests/adr.test.ts
$ grep -nE "mcp|MCP|stdio|Stdio" tests/adr.test.ts
16:test('documented MCP create example parses through the production command schema', () => {
17:  const documentation = readFileSync(new URL('../docs/mcp.md', import.meta.url), 'utf8');
EXISTS scripts/mcp.ts (uses serveStdio from @modelcontextprotocol/server/stdio)
```

All repo paths referenced by skill/features/report exist (23 checked, all
`EXISTS`): `docs/development.md`, `docs/mcp.md`, `scripts/mcp.ts`,
`scripts/migrate.ts`, `scripts/seed-work.ts`, `tests/browser/{adr,workstream,notification-timeline,compact-view,view-preference}-browser.mjs`,
`tests/{adr-integration,adr,adr-http,adr-service,adr-upgrade,work-integration,tags,work-default-view,work-layout,workstream-view,work-list-view,work-display,work-assessment-display}.test.ts`.

Quality checks:

- `SKILL.md` has valid YAML frontmatter (`name: verify-goalie`, description
  naming surface/app) and required sections Launch, Doctor, Drive, Evidence,
  Cleanup, Helpers; check-repo-ready confirms the same.
- Feature map has 5 real feature files (>=3) plus README index; every feature
  file has the 4 required H2s: `Sub-features`, `How to get to it (user POV)`,
  `Driving it with verify-goalie`, `Gotchas` (`grep -n '^## '` verified).
- Helper executable (`755`), `bash -n` syntax check exit 0.
- Fail-closed safety/ownership/cleanup verified in code and by runs:
  `resolve_instance_rel` refuses `.local/dev`, absolute paths, `..`, `//`,
  symlinks, and non-allowed prefixes; reserved live ports `4310 4320 5558
  54329 54339` refused; launch requires fresh instance dir and all prerequisites
  before creating anything; cleanup requires `.verify-goalie-instance` marker
  with matching `REL_DIR`, verifies `/proc/<pid>/cmdline` contains instance path
  before killing, verifies owned container name pattern, refuses to delete
  unmarked dirs, writes evidence outside `.local`, never prints `.env` or
  `credentials.json`.
- No placeholders/TODO/TBD/FIXME in skill files (only legitimate UI
  `placeholder=` attributes and label text matched); no fabricated claims found
  (live read-only endpoints matched the documented responses; canonical checker
  claim verified: `diff -u /home/donomarchym/Work/hc-tidy/enforce/evidence-check.mjs enforce/evidence-check.mjs` exit 0).

## 5. Independent skill run — PASS

Doctor against existing owner-authorized synthetic instance (read-only):

```text
$ bash .agents/skills/verify-goalie/scripts/verify-goalie.sh doctor --base-url http://127.0.0.1:4310
PASS: GET /health -> 200 ready (security headers present)
PASS: GET /livez -> 200 alive
PASS: GET / -> 302 /auth/login?returnTo=%2F
PASS: GET /api/work -> 401 unauthenticated
PASS: GET /api/work/adrs -> 401 unauthenticated
PASS: POST /livez -> 405 Allow: GET
PASS: doctor complete
DOCTOR_EXIT=0
```

Drive `health-auth` into fresh scratch output (outside `.local` and repo):

```text
$ bash .agents/skills/verify-goalie/scripts/verify-goalie.sh drive --base-url http://127.0.0.1:4310 --feature health-auth --out /var/tmp/verify-goalie-pstack-r2-Ao1qfb/health-auth-run-r2
PASS: drive feature health-auth complete (evidence: /var/tmp/verify-goalie-pstack-r2-Ao1qfb/health-auth-run-r2)
PASS: raw responses and summary.txt written outside instance directory
DRIVE_EXIT=0
```

Before/after health bodies:

```text
01-health-before.body: {"status":"ready"}
07-health-after.body: {"status":"ready"}
```

Fresh summary (same structure as builder artifact; timestamps differ by run):

```text
feature=health-auth
base_url=http://127.0.0.1:4310
started_utc=2026-12-18T19:37:09Z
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
finished_utc=2026-12-18T19:37:10Z
result=PASS
```

Raw evidence vs builder artifacts
(`verification/artifacts/2026-12-19-pstack-compliance/skill-run`):

- All 7 `.body.txt` files: byte-identical (`MATCH` for 01, 02, 03, 04, 05, 06, 07).
- All 7 `.headers.txt` files: identical after stripping only `Date:`
  (`MATCH(normalized)` for all 7).
- `summary.txt`: identical after stripping only `started_utc`/`finished_utc`
  (`summary MATCH(normalized)`).

Cleanup refusal for `.local/dev` (no modification; directory present before/after):

```text
$ bash .agents/skills/verify-goalie/scripts/verify-goalie.sh cleanup --instance-dir .local/dev
FAIL: refusing live workspace instance .local/dev
CLEANUP_REFUSE_EXIT=1
.local/dev before: present
.local/dev after: present
```

Launch prerequisite fail-closed re-check (safe: `pg0` absent per `command -v`;
helper exits at the prerequisite list before any podman call; no podman/journal/
systemctl invoked):

```text
$ bash .agents/skills/verify-goalie/scripts/verify-goalie.sh launch --instance-dir .local/verify-goalie-r2-launch-check --app-port 4341 --dex-port 5568 --db-port 54341 --variant demo
FAIL: missing prerequisite command(s): pg0
Install prerequisites per docs/development.md (Node 24.14+, Bun 1.4.2+, pg0 v0.15.2, Podman). Nothing was started and no instance files were created.
LAUNCH_EXIT=1
pre: instance dir absent
post: instance dir absent (fail-closed)
```

## 6. Report/artifact accuracy and safety — PASS

- Builder report/logs audit: `report.md` references match git (`main`
  `81a72b8`, `fa3dfbe`, `f747f81`, `a56b3a7`, HEAD `aea7894`). Embedded
  `check-repo-ready-ready.txt`, `doctor-live.txt`, `drive-health-auth.txt`,
  `cleanup-refuse-live.txt`, `launch-prereq.txt`,
  `evidence-check-commits*.txt` outputs match current reruns; raw `skill-run`
  evidence matches fresh run as shown above.
- Historical log note (not a defect): `logs/check-repo-ready-ship.txt` was
  captured at `a56b3a7` and records `commits ahead of origin/main: 3`; rerunning
  `--ship` at HEAD `aea7894` (with the docs-only fix commit on top) prints
  `PASS: commits ahead of origin/main: 4` and still exits 0. The report's
  `Verifier defect fix` section documents that the fix is a single commit on
  top of `a56b3a7`.
- `.local/dev` healthy/unchanged via read-only probes only (direct loopback
  failed in sandbox; configured HTTP proxy fallback with `--noproxy ''` used):

```text
http://127.0.0.1:4310/health -> 200 (proxy fallback)
health body: {"status":"ready"}
http://127.0.0.1:4310/livez -> 200 (proxy fallback)
livez body: {"status":"alive"}
http://127.0.0.1:5558/dex/.well-known/openid-configuration -> 200 (proxy fallback)
issuer=http://127.0.0.1:5558/dex
authorization_endpoint=http://127.0.0.1:5558/dex/auth
jwks_uri=http://127.0.0.1:5558/dex/keys
listeners:
LISTEN 0      4096                               127.0.0.1:5558       0.0.0.0:*
LISTEN 0      60                                 127.0.0.1:54329      0.0.0.0:*
LISTEN 0      512                                127.0.0.1:4310       0.0.0.0:*
```

- Untracked pre-existing files unchanged (hashes/mtime identical before and
  after this verification; `verify-goalie-devcontainer-20261219.md` mtime
  matches the builder report's `2026-12-19 03:10:18 +0800` claim):

```text
01093b99887dad2fe02a1a86b1da812ac517df799e6a89873f99b25d2ae43eea  verify-goalie-devcontainer-20261219.md
8aeaf3d736c4d5e29a04c625b42e1e00acedf721ae0aa5a5c8ceaa554b2dedd1  verify-goalie-pstack-20261219.md
verify-goalie-devcontainer-20261219.md | mtime=2026-12-19 03:10:18.817450386 +0800
```

- No secrets printed: no `.env`, `credentials.json`, cookie, token, or proxy
  credential values were read or emitted. No `/auth/login`, authenticated,
  write, browser, MCP, or database-mutation paths were used against live data.
- No host changes, no podman/journal/systemctl probes, no ask-queue/nono profile
  requests, no push/PR/merge, no `main` edits, no aorus1 access, no
  publish/release. Git state after verification: `main` and `origin/main` at
  `81a72b8`, HEAD at `aea7894`, only the two pre-existing untracked files plus
  this new r2 report.

## Defects

None found. Former D1 defect (`features/README.md:12` citing nonexistent
`tests/mcp-protocol.test.ts`) is resolved in `aea7894`; committed tree has no
reference to that path, and cited MCP/stdio tests exist with the claimed
coverage.

## NOT VERIFIED

- Full isolated launch (`bun run local:setup`, Dex container via podman, `pg0`
  start, `scripts/migrate.ts`, `scripts/seed-work.ts`, dev server readiness,
  `doctor --instance-dir` permission/owned-process/Dex-container checks):
  NOT VERIFIED in this sandbox because `pg0` is absent; helper fails closed
  before creating anything. No podman/journal/systemctl/host-container probes
  were run; existing fail-closed evidence (`logs/launch-prereq.txt`) was
  inspected and the prerequisite refusal was reproduced safely.
- Host-only/cleanup selftests not re-executed under the read-only constraint
  (markerless refusal, unowned-PID refusal, owned marker cleanup selftest,
  cleanup evidence survival): NOT VERIFIED by fresh run; existing committed
  logs and helper code paths were inspected.
- Authenticated UI journeys, browser automation (Playwright/Chrome), real OIDC
  login against Dex, database-backed tests/writes, isolated MCP `tools/call`:
  NOT VERIFIED; not run against the live instance by design.

## Safety confirmation

Read-only verification only. No tracked files edited, no commits, pushes, PRs,
merges, releases, or publishes. No owner app/Dex/pg0 restart, stop, or data
mutation. `.local/dev` untouched and healthy. No aorus1 or other remote host
access. Only file written in repo: this new untracked
`verify-goalie-pstack-20261219-r2.md`; scratch stayed under
`/var/tmp/verify-goalie-pstack-r2-Ao1qfb/`.

VERDICT: PASS
