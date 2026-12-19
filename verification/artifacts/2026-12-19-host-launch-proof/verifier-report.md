# Independent verification — Goalie host launch proof — 2026-12-19

Scope: read-only verification of branch `chore/host-launch-proof` at HEAD
`4948ce977876785e5345439fe651dfeca7c32066` (commit 2) with parent
`248bf9f203e9b061ecb5d7236ce7a1b9d7cdb9c5` (commit 1) and base `main`
`42f9d8aafb13025ab4f1133a547b24fefe31477f`.

No host commands (podman, journal/systemctl, launch, doctor, drive, cleanup,
nono changes) were run. Only read-only git/file inspection plus the required
mechanical gate scripts were executed. No tracked file was edited. Only this
untracked report was written.

## 1. Git/repo state — PASS

Commands and outputs:

```text
$ git rev-parse --abbrev-ref HEAD
chore/host-launch-proof

$ git rev-parse HEAD
4948ce977876785e5345439fe651dfeca7c32066

$ git rev-parse HEAD^
248bf9f203e9b061ecb5d7236ce7a1b9d7cdb9c5

$ git rev-parse main
42f9d8aafb13025ab4f1133a547b24fefe31477f

$ git log --oneline main..HEAD
4948ce9 docs(verification): correct host-proof drive path
248bf9f docs(verification): record host-side isolated launch proof

$ git rev-list --count main..HEAD
2

$ git diff --stat main..HEAD
 .../2026-12-19-host-launch-proof/logs/cleanup.log  |   1 +
 .../2026-12-19-host-launch-proof/logs/doctor.log   |  14 ++
 .../2026-12-19-host-launch-proof/logs/drive.log    |   2 +
 .../logs/instance/.verify-goalie-instance          |   7 +
 .../logs/instance/app.log                          |   4 +
 .../logs/instance/db.log                           |   2 +
 .../logs/instance/dex.log                          |  13 ++
 .../logs/instance/migrate.log                      |   0
 .../logs/instance/seed.log                         |   1 +
 .../logs/instance/setup.log                        |   4 +
 .../2026-12-19-host-launch-proof/logs/launch.log   |  16 ++
 .../2026-12-19-host-launch-proof/report.md         | 215 +++++++++++++++++++++
 .../health-auth/01-health-before.body.txt          |   1 +
 .../health-auth/01-health-before.headers.txt       |  12 ++
 .../skill-run/health-auth/02-livez.body.txt        |   1 +
 .../skill-run/health-auth/02-livez.headers.txt     |  12 ++
 .../health-auth/03-root-redirect.body.txt          |   0
 .../health-auth/03-root-redirect.headers.txt       |   8 +
 .../skill-run/health-auth/04-work-unauth.body.txt  |   1 +
 .../health-auth/04-work-unauth.headers.txt         |  10 +
 .../skill-run/health-auth/05-adrs-unauth.body.txt  |   1 +
 .../health-auth/05-adrs-unauth.headers.txt         |  10 +
 .../skill-run/health-auth/06-livez-method.body.txt |   1 +
 .../skill-run/health-auth/06-livez-method.headers.txt | 13 ++
 .../skill-run/health-auth/07-health-after.body.txt |   1 +
 .../health-auth/07-health-after.headers.txt        |  12 ++
 .../skill-run/health-auth/summary.txt              |  20 ++
 27 files changed, 382 insertions(+)

$ git diff --name-only main..HEAD | grep -v '^verification/artifacts/2026-12-19-host-launch-proof/' || echo 'none'
none

$ git diff --numstat main..HEAD | awk '{a+=$1; d+=$2; n++} END {print n" files, +"a" -"d}'
27 files, +382 -0

$ git status --porcelain --untracked-files=no
(empty)

$ git status --short
?? verify-goalie-devcontainer-20261219.md
?? verify-goalie-pstack-20261219-r2.md
?? verify-goalie-pstack-20261219.md
```

Only the 27 expected artifact files are added under
`verification/artifacts/2026-12-19-host-launch-proof/`; report.md is 215 lines
(`wc -l` = 215). No app code, CI/workflow, verify-goalie skill, `.gitignore`,
or prior artifact changes.

Committed-name secret scan:

```text
$ git ls-tree -r --name-only HEAD | grep -Ei '(^|/)(\.env|credentials\.json|pg0-launch\.log)$' || echo 'none in HEAD tree'
none in HEAD tree
$ git diff --name-only main..HEAD | grep -Ei '\.env|credentials\.json|pg0-launch\.log' || echo 'none in diff names'
none in diff names
```

## 2. Report accuracy — PASS

Read `verification/artifacts/2026-12-19-host-launch-proof/report.md` in full
(215 lines) and compared each factual claim against committed raw evidence.

### Exact commands

- Launch command in report matches `logs/launch.log` lines 1-16 and
  `logs/instance/setup.log` line 1 (`--instance-dir
  .local/verify-goalie-host-proof-20261219`, ports `4351`/`5578`/`54351`,
  `--variant demo`).
- Doctor command matches `logs/doctor.log` (`--base-url
  http://127.0.0.1:4351`, `--instance-dir
  .local/verify-goalie-host-proof-20261219`).
- Drive command now ends with `--out
  verification/artifacts/2026-12-19-host-launch-proof/skill-run/health-auth`
  (report.md line 122, fixed by commit 4948ce9), matching `logs/drive.log`
  line 1 and the committed evidence tree `skill-run/health-auth/`.
- Cleanup command matches `logs/cleanup.log`.

### Launch / seed / instance logs

- `logs/launch.log`: Dex discovery `PASS: Dex discovery -> 200
  (http://127.0.0.1:5578/dex)`; `PASS: pg0 ready on 127.0.0.1:54351`;
  `PASS: GET /health -> 200 ready (http://127.0.0.1:4351)`;
  `PASS: launch ready`; credentials file mode 600 never printed.
- `logs/instance/seed.log`: `2 goals, 3 workstreams, 8 items, 4 defined tags`.
- `logs/instance/setup.log`: `No passwords printed`; creates `.env`,
  `dex/config.yaml`, `credentials.json` with private permissions.
- `logs/instance/migrate.log`: empty (0 bytes), consistent with report's
  "empty, success" alongside the successful launch progression.
- `logs/instance/.verify-goalie-instance`: `VERSION=1`,
  `REL_DIR=.local/verify-goalie-host-proof-20261219`, `APP_PORT=4351`,
  `DEX_PORT=5578`, `DB_PORT=54351`,
  `PG_NAME=goalie-verify-goalie-host-proof-20261219`,
  `CONTAINER_NAME=goalie-verify-verify-goalie-host-proof-20261219-2118117`.
- `logs/instance/dex.log`: `dex_version=v2.45.1`, `listening on
  ... address=127.0.0.1:5578`.
- `logs/instance/db.log`: `pg0 ready on 127.0.0.1:54351; persistent data
  /home/donomarchym/Work/goalie/.local/verify-goalie-host-proof-20261219/pgdata`.
- `logs/instance/app.log`: Vite on `http://127.0.0.1:4351/`.

### Doctor log

`logs/doctor.log` has exactly 14 lines, all `PASS`. It supports: 7 HTTP checks
(health ready + security headers, livez alive, root 302
`/auth/login?returnTo=%2F`, `/api/work` 401, `/api/work/adrs` 401, POST /livez
405 Allow GET), directory mode 700, `.env` and `credentials.json` mode 600
(contents not read), app PID 2118636 and db PID 2118296 alive and owned by the
instance path, Dex container present, Dex discovery 200, and
`PASS: doctor complete`. Report's "14 `PASS` lines" and list match.

### Drive evidence

- `skill-run/health-auth/summary.txt`: `feature=health-auth`, base URL
  `http://127.0.0.1:4351`, `started_utc=2026-12-18T19:43:45Z`,
  `finished_utc=2026-12-18T19:43:46Z`, `result=PASS`, 7 PASS checks matching
  the report list.
- Raw headers/bodies: 01 health before 200 `{"status":"ready"}`; 02 livez 200
  `{"status":"alive"}`; 03 root 302 Location
  `/auth/login?returnTo=%2F`; 04 `/api/work` 401 `unauthenticated`; 05
  `/api/work/adrs` 401 `unauthenticated`; 06 `POST /livez` 405 `allow: GET`;
  07 health after 200 `{"status":"ready"}`.
- `cmp -s skill-run/health-auth/01-health-before.body.txt
  skill-run/health-auth/07-health-after.body.txt` → `IDENTICAL`.
- `logs/drive.log`: both PASS lines present, including evidence path
  `.../skill-run/health-auth`.

### Cleanup and executor-reported items

- `logs/cleanup.log`: `PASS: cleanup removed
  .local/verify-goalie-host-proof-20261219`.
- Report explicitly labels as executor-reported (not raw-captured): owner
  approval/executor shell context, pg0 temporary copy/checksum/removal
  (`Per executor record`, and listed in residual limits), post-cleanup
  container/port/live-health checks (`Executor-reported post-cleanup
  verification (not captured as a separate raw log file in this artifact)`),
  and existing live dev stack untouched/healthy (executor-reported). It states
  no separate pre-run live baseline log is included.
- Host tool versions (Node v26.13.1, Bun 1.4.5, Podman 6.2.1) are recorded as
  executor-run context with no contradicting raw evidence; Dex v2.45.1 is
  directly supported by `logs/instance/dex.log` line 1.
- Residual limits/NOT VERIFIED are explicit and consistent: authenticated
  browser journeys, OIDC login, DB-write journeys, MCP journeys NOT VERIFIED;
  scope limited to launch + doctor + read-only health-auth drive + cleanup;
  cleanup refusal selftests referenced in the earlier pstack report rather
  than repeated; list of committed raw logs matches actual tree.

No contradiction or unsupported material claim found.

## 3. Secret/safety handling — PASS

- No `.env`, `credentials.json`, or `pg0-launch.log` exists anywhere under
  the artifact directory:

```text
$ find verification/artifacts/2026-12-19-host-launch-proof -iname '.env*' -o -iname 'credentials.json' -o -iname 'pg0-launch.log' | grep -q . || echo 'none'
none
```

- Case-insensitive scan over the artifact:

```text
$ grep -rEin 'password|passwd|secret|credential|token|cookie|authorization|bearer|api[_-]?key|private[_-]?key|BEGIN (RSA|EC|OPENSSH)|postgres(ql)?://|PGPASSWORD|DATABASE_URL|client_secret|session' .
./logs/doctor.log:9:PASS: private file .local/verify-goalie-host-proof-20261219/credentials.json mode 600 (contents not read)
./logs/instance/dex.log:5:... msg="config connector: local passwords enabled"
./logs/instance/dex.log:9:... msg="config refresh tokens rotation" enabled=true
./logs/instance/setup.log:2:Created .../.env, .../dex/config.yaml, and .../credentials.json with private permissions.
./logs/instance/setup.log:3:Instance state: ... No passwords printed.
./logs/launch.log:15:INFO: credentials: .../credentials.json (mode 600; never printed)
./report.md:89,110,187,190-201: report prose about non-printing/absence of secrets.
```

All matches are benign filenames/log phrases/report prose; no password value,
token, cookie, connection URI, or credential content appears. No suspected
secret value was found or printed.

- `setup.log` states `No passwords printed`; `doctor.log` states `.env` and
  `credentials.json` contents not read; `launch.log` says credentials file
  never printed; report says so accurately and states no password values
  appear.
- Report makes no claim of nono/sandbox profile change; explicitly states no
  sandbox widening and no permanent nono profile change, and that live stack/
  containers were untouched. This unit's diff contains only the proof
  artifact, so no host-state or config change is recorded.
- Drive evidence is unauthenticated read-only HTTP only; no cookies or
  `/auth/login` appear in raw headers/bodies.

## 4. Mechanical gates after last change — PASS

Commands run from `/home/donomarchym/Work/goalie` (re-run after writing this
untracked report; outputs identical):

```text
$ node enforce/evidence-check.mjs commits --repo . --range main..HEAD --strict
evidence OK
exit=0

$ ~/.agents/skills/chief-dispatch/scripts/check-repo-ready.sh /home/donomarchym/Work/goalie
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

$ ~/.agents/skills/chief-dispatch/scripts/check-repo-ready.sh /home/donomarchym/Work/goalie --ship
... same 15 PASS lines ...
PASS: ship branch: chore/host-launch-proof
PASS: no uncommitted tracked changes
PASS: commits ahead of origin/main: 2
PASS: strict commit evidence resolves for origin/main..HEAD
PASS: committed verification artifacts exist under verification/artifacts/
READY: /home/donomarchym/Work/goalie (ship mode)
exit=0
```

Commit stats:

```text
$ git show --stat --oneline HEAD
4948ce9 docs(verification): correct host-proof drive path
 verification/artifacts/2026-12-19-host-launch-proof/report.md | 2 +-
 1 file changed, 1 insertion(+), 1 deletion(-)

$ git show --stat --oneline 248bf9f
248bf9f docs(verification): record host-side isolated launch proof
 ...
 27 files changed, 382 insertions(+)
```

Commit messages and Evidence resolution:

```text
$ git log -1 --format='%B' HEAD
docs(verification): correct host-proof drive path

- point drive --out at skill-run/health-auth to match logs/drive.log and the committed evidence tree
Evidence: artifact: verification/artifacts/2026-12-19-host-launch-proof/report.md
Evidence: artifact: verification/artifacts/2026-12-19-host-launch-proof/logs/drive.log
Evidence: artifact: verification/artifacts/2026-12-19-host-launch-proof/skill-run/health-auth/summary.txt

$ git log -1 --format='%B' 248bf9f
docs(verification): record host-side isolated launch proof

Evidence: artifact: verification/artifacts/2026-12-19-host-launch-proof/report.md
Evidence: artifact: verification/artifacts/2026-12-19-host-launch-proof/logs/launch.log
Evidence: artifact: verification/artifacts/2026-12-19-host-launch-proof/logs/doctor.log
Evidence: artifact: verification/artifacts/2026-12-19-host-launch-proof/logs/drive.log
Evidence: artifact: verification/artifacts/2026-12-19-host-launch-proof/logs/cleanup.log
Evidence: artifact: verification/artifacts/2026-12-19-host-launch-proof/skill-run/health-auth/summary.txt
```

All 6 Evidence lines in 248bf9f and all 3 in 4948ce9 resolve to existing
artifact files (`OK` for each). Commit-message secret scan returned
`no secret-like terms in commit messages`.

## 5. Scope/contract — PASS

- Docs/artifact-only commits: 27 files added under
  `verification/artifacts/2026-12-19-host-launch-proof/` in 248bf9f; HEAD
  4948ce9 changes only report.md line 122 (`--out` path correction, 1
  insertion/1 deletion).
- No app code, skill, workflow, prior artifact, or host state change.
- Three prior untracked reports remain untracked and unmodified by the branch:

```text
verify-goalie-devcontainer-20261219.md     sha256=01093b99887dad2fe02a1a86b1da812ac517df799e6a89873f99b25d2ae43eea mtime=2026-12-19 03:10:18 +0800
verify-goalie-pstack-20261219.md           sha256=8aeaf3d736c4d5e29a04c625b42e1e00acedf721ae0aa5a5c8ceaa554b2dedd1 mtime=2026-12-19 03:35:53 +0800
verify-goalie-pstack-20261219-r2.md        sha256=536c3c8a868a87b125f6d8dabd2e512431ac265b5a8444439a34f13d7f905c63 mtime=2026-12-19 03:37:29 +0800
```

- No push, PR, or merge performed; branch ahead of origin/main by 2 commits
  per ship-mode gate.
- After writing this verifier report, `git status --short` shows exactly the
  three prior untracked reports plus this new untracked report, with no tracked
  modifications.

No defects or blockers found.

VERDICT: PASS
