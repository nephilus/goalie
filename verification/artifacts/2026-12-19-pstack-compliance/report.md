# Pstack compliance + verification skill bootstrap — 2026-12-19

## Goal

Make `/home/donomarchym/Work/goalie` pstack-compliant on branch
`chore/pstack-compliance` without application behavior changes, add a
tailored executable `verify-goalie` skill, and prove its read-only
verification path against the owner-authorized synthetic local instance.

## Branch and commits

- Base: `main` at `81a72b889a5c276bd0a3be66771ac9b16c27afff`
- Branch: `chore/pstack-compliance`
- `fa3dfbe` — `chore(pstack): add strict evidence scaffolding`
- `f747f81` — `chore(verify): add goalie verification skill and helpers`
- Report commit: the HEAD commit on `chore/pstack-compliance` containing this
  file (a commit cannot embed its own SHA; run `git rev-parse HEAD`).

## Files added

Pstack scaffolding:

- `.pstack/evidence.yml` (`strict: true`)
- `enforce/evidence-check.mjs` (executable; identical to canonical
  `/home/donomarchym/Work/hc-tidy/enforce/evidence-check.mjs`)
- `.github/workflows/evidence.yml` (PR body + push commit range checks)
- `.github/pull_request_template.md` (Finish condition, Why, What changed,
  Scope, Tradeoffs, Blast Radius, Verification, Independent verifier,
  Deferrals, Layer)

Verification skill:

- `.agents/skills/verify-goalie/SKILL.md`
- `.agents/skills/verify-goalie/features/README.md`
- `.agents/skills/verify-goalie/features/auth-health.md`
- `.agents/skills/verify-goalie/features/work-list-and-tasks.md`
- `.agents/skills/verify-goalie/features/workstream-review.md`
- `.agents/skills/verify-goalie/features/adrs-approvals-inbox.md`
- `.agents/skills/verify-goalie/features/goals-tags-people.md`
- `.agents/skills/verify-goalie/scripts/verify-goalie.sh` (executable;
  `launch`, `doctor`, `drive`, `cleanup`)

Proof artifacts:

- `verification/artifacts/2026-12-19-pstack-compliance/report.md`
- `verification/artifacts/2026-12-19-pstack-compliance/logs/` (exact command
  logs for launch refusal, doctor, drive, cleanup refusals, cleanup selftest,
  evidence survival, readiness, strict evidence)
- `verification/artifacts/2026-12-19-pstack-compliance/skill-run/` (raw
  HTTP headers/bodies and `summary.txt` from `drive --feature health-auth`)

The only pre-existing untracked file, `verify-goalie-devcontainer-20261219.md`,
was left untouched and uncommitted (mtime remains 2026-12-19 03:10:18 +0800).

## check-repo-ready output

Command:

```sh
/home/donomarchym/.agents/skills/chief-dispatch/scripts/check-repo-ready.sh /home/donomarchym/Work/goalie
```

Output (exit 0; also in `logs/check-repo-ready-ready.txt`):

```text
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
```

`--ship` output (exit 0; also in `logs/check-repo-ready-ship.txt`):

```text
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
```

## Strict commit evidence

Command:

```sh
node enforce/evidence-check.mjs commits --repo . --range main..HEAD --strict
```

Output (exit 0; also in `logs/evidence-check-commits.txt`):

```text
evidence OK
```

The same command was run before and after amending the report commit; output
remained `evidence OK` with exit 0.

## Verification skill proof (commands, exit codes, outputs)

### 1. Launch (documented path, fail-closed in this sandbox)

Command:

```sh
bash .agents/skills/verify-goalie/scripts/verify-goalie.sh launch \
  --instance-dir .local/verify-goalie-launch-demo \
  --app-port 4341 --dex-port 5568 --db-port 54341 --variant demo
```

Result: exit 1; no instance directory created (`logs/launch-prereq.txt`):

```text
FAIL: missing prerequisite command(s): pg0
Install prerequisites per docs/development.md (Node 24.14+, Bun 1.4.2+, pg0 v0.15.2, Podman). Nothing was started and no instance files were created.
```

Confirmed afterward: `.local/verify-goalie-launch-demo` does not exist.

### 2. Doctor (read-only against owner synthetic instance)

Command:

```sh
bash .agents/skills/verify-goalie/scripts/verify-goalie.sh doctor \
  --base-url http://127.0.0.1:4310
```

Result: exit 0 (`logs/doctor-live.txt`):

```text
PASS: GET /health -> 200 ready (security headers present)
PASS: GET /livez -> 200 alive
PASS: GET / -> 302 /auth/login?returnTo=%2F
PASS: GET /api/work -> 401 unauthenticated
PASS: GET /api/work/adrs -> 401 unauthenticated
PASS: POST /livez -> 405 Allow: GET
PASS: doctor complete
```

### 3. Drive mapped feature `health-auth` (read-only)

Command:

```sh
bash .agents/skills/verify-goalie/scripts/verify-goalie.sh drive \
  --base-url http://127.0.0.1:4310 \
  --feature health-auth \
  --out verification/artifacts/2026-12-19-pstack-compliance/skill-run
```

Result: exit 0 (`logs/drive-health-auth.txt`):

```text
PASS: drive feature health-auth complete (evidence: verification/artifacts/2026-12-19-pstack-compliance/skill-run)
PASS: raw responses and summary.txt written outside instance directory
```

Raw evidence summary (`skill-run/summary.txt`):

```text
feature=health-auth
base_url=http://127.0.0.1:4310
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
result=PASS
```

Before/after `GET /health` body: `{"status":"ready"}` both times
(`01-health-before.body.txt`, `07-health-after.body.txt`); before/after
headers both `HTTP/1.1 200 OK`, `cache-control: no-store`,
`x-frame-options: DENY`. No cookies, credentials, writes, or `/auth/login`
were sent. Direct loopback failed in this sandbox and the helper used the
configured HTTP proxy fallback with `--noproxy ''` as documented.

A helper-only bug found during this proof (uppercase `DENY` expectation
compared against lowercase header value) was fixed in
`.agents/skills/verify-goalie/scripts/verify-goalie.sh`; no application code
was changed.

### 4. Cleanup safety and survival

- Refuse live workspace (`logs/cleanup-refuse-live.txt`), exit 1:
  `FAIL: refusing live workspace instance .local/dev`; `.local/dev` still
  exists.
- Refuse markerless directory (`logs/cleanup-refuse-markerless.txt`), exit 1:
  `FAIL: refusing cleanup: .local/verify-goalie-markerless-selftest lacks .verify-goalie-instance marker (not created by verify-goalie launch)`;
  directory preserved, then removed manually by the test.
- Refuse unowned process (`logs/cleanup-refuse-unowned-pid.txt`), exit 1:
  `FAIL: app PID <pid> does not contain .local/verify-goalie-cleanup-ownership-selftest; refusing to terminate`
  and `FAIL: failed to stop all owned resources; instance directory retained for inspection`.
  The unrelated `sleep` PID remained alive and the test directory was
  retained, then cleaned by the test.
- Owned marker selftest (`logs/cleanup-selftest.txt`), exit 0:
  `PASS: cleanup removed .local/verify-goalie-cleanup-selftest`.
- Survival proof (`logs/cleanup-and-survival.txt`): after cleanup,
  `skill-run/summary.txt` still exists, `.local/dev` still exists, no
  `.local/verify-goalie-*` selftest directories remain, and no failed launch
  directory exists.

## What stays untouched

- `main` branch is still at `81a72b889a5c276bd0a3be66771ac9b16c27afff`; no push,
  PR, or merge was performed.
- Running owner app/Dex/pg0 and `.local/dev` private files/records were not
  stopped, restarted, mutated, or read for secrets.
- Existing CI/release workflows and app source code were not modified.
- `verify-goalie-devcontainer-20261219.md` remains untouched and untracked.

## NOT VERIFIED

- Live isolated launch (`local:setup`, Dex container start, pg0 start,
  migrate, seed, dev server readiness, `doctor --instance-dir` process/Dex
  checks) was not proven here: `pg0` is absent in the nono sandbox and
  `launch` correctly failed closed before creating anything (exact command
  and output in section 1 and `logs/launch-prereq.txt`). Podman was not
  exercised because the prerequisite check exited first; no sandbox profile
  changes were requested or attempted.
- Authenticated UI journeys, browser automation (external Playwright/Chrome),
  OIDC login, database writes, and trusted stdio MCP were not run against the
  live workspace; only the owner-authorized read-only HTTP path above was
  proven.

## Verifier defect fix

Fresh verifier t104 returned `VERDICT: FAIL` on the single defect that
`.agents/skills/verify-goalie/features/README.md:12` cited a nonexistent MCP
protocol test file. The README now cites the real repository MCP/stdio
coverage in `tests/adr-integration.test.ts` (which launches `scripts/mcp.ts`
over `StdioClientTransport`, gated on `WORK_TEST_DATABASE_URL`) plus
`tests/adr.test.ts`, and the nonexistent path is removed. Fix commit is the
single commit on top of `a56b3a7`; no application code, workflows, or prior
history changed.
