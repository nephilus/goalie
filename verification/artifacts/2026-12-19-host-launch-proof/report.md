# Host-side isolated Goalie launch proof — 2026-12-19

## Goal

Prove the full `verify-goalie` isolated-instance lifecycle on the host outside
nono: fail-closed `launch` (setup, Dex, pg0, migrate, demo seed, app readiness),
read-only `doctor`, read-only `drive --feature health-auth`, and `cleanup`,
while leaving the existing live dev container/app/Dex/pg0 untouched.

This artifact is a documentation-only commit. The host proof was executed once
by Chief on 2026-12-19; no host execution, podman, journal, systemctl, or launch
was run while writing this report.

## Owner approval and executor

- Owner approved one bounded host-side full launch proof outside nono on
  2026-12-19.
- Executor: Chief ran the proof in an unsandboxed shell because fresh omp
  processes are wrapped by nono and cannot start Podman/pg0. No fresh omp
  process ran podman. No sandbox widening and no permanent nono profile change
  were made.
- The proof used the committed `verify-goalie` helper and its cleanup path.

## Base and branch

- Base: `main` at `42f9d8aafb13025ab4f1133a547b24fefe31477f`.
- Branch: `chore/host-launch-proof`.
- Commit contains this report and the raw evidence files under
  `verification/artifacts/2026-12-19-host-launch-proof/`. The commit SHA is not
  embedded in this file; resolve it with `git rev-parse HEAD`.

## Host tool versions

- Node `v26.13.1`
- Bun `1.4.5`
- Podman `6.2.1`
- Dex `v2.45.1` in the isolated container (observed in
  `logs/instance/dex.log`)

### pg0 temporary copy

The host lacked `pg0`. Per executor record, a temporary copy of the pinned
`pg0` v0.15.2 binary from the existing devcontainer `/usr/local/bin/pg0` was
placed at `/var/tmp/goalie-host-pg0-PHoJAY/pg0` with matching SHA-256
`06c4678ff7b461dba8ed1f95c5e202ead3b57b70f549a22c17a94985121c0bf5`. The
temporary directory was removed after the proof. No persistent installation
was made.

## Isolated instance

- Instance directory: `.local/verify-goalie-host-proof-20261219` (fresh,
  ignored).
- Variant: `demo` (synthetic identities only; seeded synthetic work).
- App: `http://127.0.0.1:4351`.
- Dex: `http://127.0.0.1:5578/dex`; container
  `goalie-verify-verify-goalie-host-proof-20261219-2118117`.
- Database: `127.0.0.1:54351`, pg0 name
  `goalie-verify-goalie-host-proof-20261219`.

## Commands and results

All commands were run from `/home/donomarchym/Work/goalie`. Exit codes below
are the executor-recorded results; raw output is in the referenced log files.

### 1. Launch — exit 0

```sh
bash .agents/skills/verify-goalie/scripts/verify-goalie.sh launch \
  --instance-dir .local/verify-goalie-host-proof-20261219 \
  --app-port 4351 --dex-port 5578 --db-port 54351 \
  --variant demo
```

Raw output: `logs/launch.log`.

Observed results:

- Prerequisites and ports verified; isolated instance created.
- Dex discovery `200` on `http://127.0.0.1:5578/dex`.
- `pg0 ready on 127.0.0.1:54351`.
- Migrations ran (`logs/instance/migrate.log` is empty, success).
- Demo seed (`logs/instance/seed.log`): 2 goals, 3 workstreams, 8 items,
  4 defined tags.
- App started on `http://127.0.0.1:4351`; `GET /health -> 200 ready`.
- `PASS: launch ready`.

Instance logs were copied to `logs/instance/` before cleanup:
`setup.log`, `db.log`, `migrate.log`, `seed.log`, `app.log`, `dex.log`, and
the `.verify-goalie-instance` marker. `setup.log` states no passwords were
printed. `dex.log` shows Dex listening on `127.0.0.1:5578`.

### 2. Doctor — exit 0

```sh
bash .agents/skills/verify-goalie/scripts/verify-goalie.sh doctor \
  --base-url http://127.0.0.1:4351 \
  --instance-dir .local/verify-goalie-host-proof-20261219
```

Raw output: `logs/doctor.log`.

14 `PASS` lines including:

- `GET /health -> 200 ready` with security headers present.
- `GET /livez -> 200 alive`.
- `GET /` redirects `302 /auth/login?returnTo=%2F`.
- `GET /api/work -> 401 unauthenticated`.
- `GET /api/work/adrs -> 401 unauthenticated`.
- `POST /livez -> 405 Allow: GET`.
- Instance directory mode `700`; `.env` and `credentials.json` mode `600`
  (contents not read).
- App PID `2118636` and db PID `2118296` alive and owned by the instance path.
- Dex container present; Dex discovery `200`.
- `doctor complete`.

### 3. Read-only drive `health-auth` — exit 0

```sh
bash .agents/skills/verify-goalie/scripts/verify-goalie.sh drive \
  --base-url http://127.0.0.1:4351 \
  --feature health-auth \
  --out verification/artifacts/2026-12-19-host-launch-proof/skill-run/health-auth
```

Raw output: `logs/drive.log`; raw headers and bodies plus `summary.txt` under
`skill-run/health-auth/`.

Summary result `PASS` (`started_utc=2026-12-18T19:43:45Z`,
`finished_utc=2026-12-18T19:43:46Z`, `result=PASS`) with all 7 checks:

- `GET /health` before: `200 ready`.
- `GET /livez`: `200 alive`.
- `GET /`: `302 /auth/login?returnTo=%2F`.
- `GET /api/work`: `401 unauthenticated`.
- `GET /api/work/adrs`: `401 unauthenticated`.
- `POST /livez`: `405 Allow: GET`.
- `GET /health` after: `200 ready`, identical to before.

### 4. Cleanup — exit 0

```sh
bash .agents/skills/verify-goalie/scripts/verify-goalie.sh cleanup \
  --instance-dir .local/verify-goalie-host-proof-20261219
```

Raw output: `logs/cleanup.log`: `PASS: cleanup removed
.local/verify-goalie-host-proof-20261219`.

Executor-reported post-cleanup verification (not captured as a separate raw
log file in this artifact):

- Instance directory removed.
- Owned Dex container gone; only pre-existing containers `125a158c1cc1` and
  `9549e899b05f` remained.
- Ports `4351`, `5578`, `54351` no longer listening.
- Existing live app/Dex/pg0 still healthy:
  `live_health=200 live_livez=200 live_dex=200`.

## Before/after live health

- Isolated instance: `GET /health` before and after the drive were both
  `200 ready` and byte-identical (`01-health-before.body.txt` and
  `07-health-after.body.txt`), proven in `skill-run/health-auth/summary.txt`.
- Existing live environment after cleanup: executor-reported
  `live_health=200 live_livez=200 live_dex=200`. No separate pre-run live
  baseline log is included in this artifact.

## Cleanup proof

`logs/cleanup.log` records the helper removing only the owned instance
directory. Executor-reported checks confirmed the instance directory and owned
Dex container were gone, the three instance ports were closed, and the
pre-existing containers and live dev stack remained running and healthy.

## Untouched items

- Existing devcontainer/app/Dex/pg0 at `.local/dev` (`4310`/`5558`/`54329`)
  remained untouched and healthy (executor-reported).
- Existing containers `125a158c1cc1` and `9549e899b05f` remained.
- Prior untracked reports `verify-goalie-devcontainer-20261219.md`,
  `verify-goalie-pstack-20261219.md`, and
  `verify-goalie-pstack-20261219-r2.md` were left untracked and unmodified.
- No permanent nono profile change and no sandbox widening.
- No app code, CI/workflow files, `verify-goalie` skill files, or prior
  artifacts were changed.

## Safety and secret handling

- `pg0-launch.log` was deliberately not copied into this artifact because it
  contains the generated ephemeral synthetic database password. It was not
  recreated or copied here, and no password value appears in this report or
  artifact.
- `setup.log` states no passwords were printed; `doctor.log` records that
  `.env` and `credentials.json` contents were not read; no `.env` or
  `credentials.json` file is present in this artifact.
- During report packaging, a case-insensitive scan of the artifact directory
  found no secret values. Only benign log phrases matched:
  `config connector: local passwords enabled`, `config refresh tokens
  rotation`, and `No passwords printed`.
- The drive used only unauthenticated read-only HTTP endpoints; it sent no
  cookies, credentials, or `/auth/login`.

## Residual limits / NOT VERIFIED

- Authenticated browser journeys, OIDC login, database-write journeys, and MCP
  journeys were **NOT VERIFIED** by this proof.
- This proof covers full isolated launch + doctor + read-only `health-auth`
  drive + cleanup only.
- Cleanup refusal selftests remain in the earlier pstack compliance report
  (`verification/artifacts/2026-12-19-pstack-compliance/report.md`); they were
  not repeated here.
- The pg0 temporary copy/checksum/removal, post-cleanup container/port checks,
  and live-health values are executor-reported; the committed raw logs for this
  run are `logs/launch.log`, `logs/doctor.log`, `logs/drive.log`,
  `logs/cleanup.log`, `logs/instance/*`, and `skill-run/health-auth/*`.
