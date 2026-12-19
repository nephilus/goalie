# Goalie local-development devcontainer migration verification — 2026-12-19

Verifier: fresh independent read-only agent (did not write the setup).
Scope: verify the migration of goalie local development from WSL to this laptop and its devcontainer setup. No host/container mutations, no tracked edits, no secret disclosure.

## 1. Repo state and scope — PASS

Commands run in `/home/donomarchym/Work/goalie`:

```
$ git rev-parse HEAD origin/main
81a72b889a5c276bd0a3be66771ac9b16c27afff
81a72b889a5c276bd0a3be66771ac9b16c27afff

$ git status --short --branch
## main...origin/main

$ git diff --stat
(empty)

$ git diff --cached --stat
(empty)

$ git status --ignored --short
!! .local/
!! .react-router/
!! build/
!! node_modules/

$ git ls-files --others --exclude-standard
(empty)

$ git ls-files .local node_modules
(empty)

$ git check-ignore -v .local/dev/.env .local/dev/credentials.json node_modules build .react-router
.gitignore:7:.local/	.local/dev/.env
.gitignore:7:.local/	.local/dev/credentials.json
.gitignore:1:node_modules/	node_modules
.gitignore:2:build/	build
.gitignore:3:.react-router/	.react-router
```

- HEAD and origin/main match at `81a72b889a5c276bd0a3be66771ac9b16c27afff`; no tracked modifications or staged changes.
- Only ignored directories present: `.local/`, `.react-router/`, `build/`, `node_modules/`.
- `.local/` contains only `dev/` and `setup-evidence/`; no `.omp/` directory exists (`ls -ld .omp` -> No such file or directory), confirming the WSL `.omp/` was not transferred.
- `verify-goalie-devcontainer-20261219.md` was absent before this report and is the only new untracked report file (non-ignored untracked list was empty before writing it).

## 2. Host toolchain and private-instance state — PARTIAL (live tool version NOT VERIFIED)

Direct execution checks:

```
$ /home/donomarchym/.local/bin/devcontainer --version
bash: /home/donomarchym/.local/bin/devcontainer: /usr/bin/env: bad interpreter: Permission denied
```

- Sandbox blocked executing the devcontainer entrypoint via `/usr/bin/env node`. Exact command outcome recorded; NOT VERIFIED live. Cross-check: `.local/setup-evidence/live-state.txt` records `devcontainer_version=0.93.0`; `/home/donomarchym/.local/bin/devcontainer` is a symlink to `../lib/node_modules/@devcontainers/cli/devcontainer.js` starting with `#!/usr/bin/env node`.
- `command -v podman` -> `/usr/sbin/podman`, `readlink -f` -> `/usr/bin/podman`.
- `podman --version` NOT VERIFIED (allowed-deny outcome): `Failed to obtain podman configuration: parsing containers.conf: open /etc/containers/containers.conf.d: operation not permitted`. Per instructions, podman live checks are marked NOT VERIFIED; `.local/setup-evidence/live-state.txt` records `podman version 6.2.1`.
- `.devcontainer/devcontainer.json` and `.devcontainer/Dockerfile` match the build log: base `node:24.14.0-bookworm-slim@sha256:d8e448a56fc63242f70026718378bd4b00f8c82e78d20eefb199224a4d8e33d8`, `npm install --global bun@1.4.2`, pg0 `v0.15.2` download with checksum `06c4678f...c0bf5` verified (`/usr/local/bin/pg0: OK`). Build log metadata and run args match devcontainer.json (`NODE_OPTIONS`, `PG0_HOME`, `remoteUser=node`, `--network=host`, `--cpus=2`, `--memory=3g`, `no-new-privileges`).

Ignored instance permissions:

```
$ stat -c '%a %n' .local/dev .local/dev/.env .local/dev/credentials.json .local/dev/dex/config.yaml
700 .local/dev
600 .local/dev/.env
600 .local/dev/credentials.json
600 .local/dev/dex/config.yaml
```

- No file contents of `.env`, `credentials.json`, or `dex/config.yaml` were read or printed.

## 3. Evidence integrity — PASS

Files inspected in `.local/setup-evidence/` (bun-install.log, checks.log, container-info.txt, db-state.json, devcontainer-up.log, dex-container-id.txt, live-state.txt, local-setup.log, migrate-seed.log):

- `devcontainer-up.log` ends with:
  `{"outcome":"success","containerId":"125a158c1cc1240fe110500cf09be0a1457b262c997cb5d39392d14c5d789669","remoteUser":"node","remoteWorkspaceFolder":"/workspaces/goalie",...}`
  and image build committed `vsc-goalie-46d9c00ffc875e9ea267196d24f10f8aee9e5269afff1a4c3a68e2e2802d88dd` tagged `localhost/...:latest`.
- `bun-install.log`: `bun install v1.4.2`, ends `270 packages installed [1.68s]`.
- `local-setup.log`: reports creation of `.local/dev/.env`, `dex/config.yaml`, `credentials.json` with private permissions, state `No passwords printed.` No credentials appear.
- `migrate-seed.log`: migration step followed by `Seeded labelled synthetic work: 2 goals, 3 workstreams, 8 items, 4 defined tags. Existing legacy business records are untouched.`
- `checks.log`: typecheck (`react-router typegen && tsc --noEmit`), TAP summary `# tests 154`, `# pass 154`, `# fail 0`, `# skipped 0`, then `bun --no-env-file ... build` succeeded (client + SSR).
- `live-state.txt`: `devcontainer_version=0.93.0`, `podman_version=podman version 6.2.1`, `livez_http=200` body `{"status":"alive"}`, `health_http=200` body `{"status":"ready"}`, `root_http=302`, `dex_issuer_http=200`, loopback listeners on 5558, 54329, 4310, container `125a158c1cc1` Up, `goalie-dev-dex` `9549e899b05f` Up.
- `container-info.txt`: inside container `uid=1000(node) gid=1000(node)`, `node=v24.14.0`, `bun=1.4.2`, `pg0=pg0 0.15.2`, `workspace=/workspaces/goalie`, pg0 ready on `127.0.0.1:54329`.
- `db-state.json`: migrations `n=14`, latest `0014`; counts `simple_goals=2`, `simple_workstreams=3`, `simple_items=8`, `simple_tags=4`, `people=3`.
- `dex-container-id.txt`: `9549e899b05f460370b095781bd1bcea8787f7c47f32fabc10a50d7680ec35da`, matching live-state's `goalie-dev-dex` container prefix.

## 4. Live read-only checks — PARTIAL (NOT VERIFIED due sandbox)

- `ss -ltn` succeeded and shows the three listeners:
  ```
  LISTEN 0 4096 127.0.0.1:5558 0.0.0.0:*
  LISTEN 0   60 127.0.0.1:54329 0.0.0.0:*
  LISTEN 0  512 127.0.0.1:4310 0.0.0.0:*
  ```
- HTTP probes from this verifier were NOT VERIFIED:
  ```
  $ curl -sS ... http://127.0.0.1:4310/livez
  curl: (7) Failed to connect to 127.0.0.1:4310 after 0 ms: Could not connect to server
  ```
  Same connection failure for `http://127.0.0.1:4310/health`, `http://127.0.0.1:4310/`, and `http://127.0.0.1:5558/dex/.well-known/openid-configuration` (exit 7, HTTP 000). The sandbox denies/presents loopback connections as refused even though listeners are visible; no workaround attempted. Recorded live-state evidence shows expected 200/200/302/200.
- `git check-ignore` verified ignore rules for `.local/dev/.env`, `.local/dev/credentials.json`, `node_modules`, `build`, `.react-router` (see section 1).
- No `podman`/`devcontainer exec`, container mutations, host installs, or privileged commands were run.

## 5. Safety and secret hygiene — PASS

- Scanned `.local/setup-evidence/` for password/secret/key/token patterns; only match was the literal phrase `No passwords printed.` in `local-setup.log`. No credential values printed in logs or in this report.
- `.local/` and `node_modules/` are ignored via `.gitignore`; no tracked files under `.local` or `node_modules`.
- No `.omp/` or `.local/rebuild/` from the WSL handover is present; no evidence of copied old-host MCP/person credentials.
- No nono profile changes were made by this verifier (read-only commands only). Nono/profile state itself was not independently audited beyond the sandbox denial observed above.

## 6. Assessment

The repository is clean at the expected main revision with no tracked changes, the devcontainer build matches the pinned Dockerfile/devcontainer.json, private instance files exist with 700/600 permissions and are ignored, evidence logs demonstrate dependency install, typecheck, 154/154 passing tests, build, migrations through 0014, synthetic seeding, and live loopback services. Remaining live probes (devcontainer CLI version execution, podman version, HTTP endpoints from inside this verifier's sandbox) are NOT VERIFIED solely due to sandbox restrictions, with reliable prior artifacts for each. No blockers for owner use.

VERDICT: PASS
