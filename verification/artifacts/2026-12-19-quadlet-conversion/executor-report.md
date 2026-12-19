# Goalie aorus1 Quadlet conversion report (2026-12-18 UTC / 2026-12-19 local)

Goal: convert the live Goalie deployment on aorus1 (core user) to rootless Podman with Quadlet managing Goalie app and PostgreSQL in one pod, preserving the existing `goalie-postgres-data` volume and `goalie` database, keeping shared ZITADEL and old WSL stacks untouched, and preserving host MCP over SSH.

## Outcome

PASS. Goalie app and PostgreSQL now run in one rootless Podman Quadlet pod (`goalie`, infra container `goalie-infra`) under `core`'s user systemd. Quadlet files are in `/var/home/core/.config/containers/systemd/`. Old hand-written `goalie-app.service` and `goalie-postgres.service` are stopped, disabled, and removed. App health, auth redirect chain to new ZITADEL login, data counts, OIDC bindings, Chief editor principal, host MCP `identity`, and a full stop/start cycle all passed.

Google-free environment note: commands below were executed with noninteractive `ssh aorus1` as user `core`. No secrets were printed or placed on command lines; environment values below are masked.

## Scope boundaries observed

- Shared ZITADEL (`dctlab-shared-auth-db/api/login` units, containers, data, DB) was not modified, restarted, or converted. Verified before/after: all three units active, `ActiveEnterTimestamp` 21:01:17–21:01:19 UTC unchanged, containers started at `2026-12-18T21:01:15Z`/`17Z`/`18Z`, ports `127.0.0.1:54488`, `127.0.0.1:8088`, `127.0.0.1:3008` still listening.
- Old WSL Goalie and WSL ZITADEL were not touched. On the laptop, `ss -ltn` still showed listeners on `127.0.0.1:4310`, `127.0.0.1:5558`, `127.0.0.1:54329`. A local `curl http://127.0.0.1:4310/health` failed with `curl: (7) Failed to connect` from the sandbox, so content-level WSL health was not independently verified.
- No `podman volume prune`, no destructive cleanup, no reboot, no tracked repo edits, no commits/PRs, no nono profile changes, no direct GitHub/main changes.

## Before state (aorus1, core)

Versions: `podman version 5.8.7`, `systemd 259 (259.9-1.fc44)`. `loginctl show-user core -p Linger` => `Linger=yes`.

Old units (both `enabled` and `active`):

- `FragmentPath=/var/home/core/.config/systemd/user/goalie-app.service`
  - `WorkingDirectory=/var/home/core/goalie`
  - `ExecStart=/usr/bin/env -i HOME=/var/home/core USER=core PATH=/var/home/core/.local/bin:/usr/bin:/bin /var/home/core/.local/bin/bun --env-file=/var/home/core/.local/share/goalie/prod.env node_modules/@react-router/serve/bin.cjs /var/home/core/goalie/build/server/index.js`
  - `ExecStartPost` waited on `http://127.0.0.1:4320/health`.
- `FragmentPath=/var/home/core/.config/systemd/user/goalie-postgres.service`
  - `ExecStart=/usr/bin/podman start --attach goalie-postgres`
  - container `goalie-postgres`, image `docker.io/library/postgres:18.1` (image ID `ae1a6a12d1a7a082e4140f9e567a9765229b88bf686b974781233f03076edf89`), env file `/var/home/core/.local/share/goalie/postgres.env`, named volume `goalie-postgres-data` mounted at `/var/lib/postgresql`, host port `127.0.0.1:54339->5432`.
  - old container ID `d2d2ea9043b154d5c94ac85b22b4583aa0dbe3dc38b18d267c66838b40b9928b`.

Before endpoints/data:

- `GET http://127.0.0.1:4320/health` => `200 {"status":"ready"}`
- `GET http://127.0.0.1:4320/livez` => `200 {"status":"alive"}`
- `GET http://127.0.0.1:4320/` => `302 location: /auth/login?returnTo=%2F`
- Listeners: `127.0.0.1:4320` owned by host `bun` pid `100711`; `127.0.0.1:54339` rootlessport; Tailscale `100.78.65.107%tailscale0:4320` and `:9444`.
- `tailscale serve status`: `https://aorus1.troodon-fort.ts.net:4320 (tailnet only) |-- / proxy http://127.0.0.1:4320`.
- Data: `goalie` DB; databases `goalie`, `goalie_pre_cutover`, `postgres`, `template0`, `template1`.
- Counts before: `people=7`, `oidc_subject_bindings=6`, `simple_items=43`, `simple_goals=4`, `simple_workstreams=11`, `simple_updates=27`, `simple_adrs=1`, `simple_tags=8`.
- OIDC bindings issuers before: `https://aorus1.troodon-fort.ts.net:9444 | 6`.
- Chief person before: `3abf3cae-7eeb-4fa7-bcd5-ea5c27134ee6 | chief-agent@example.test | editor`.
- Volume before: `goalie-postgres-data`, mountpoint `/var/home/core/.local/share/containers/storage/volumes/goalie-postgres-data/_data`, driver `local`, created `2026-12-18T21:03:04.846311896Z`.
- Host images: no Goalie or Bun image cached; `docker.io/library/alpine:latest` and existing service images present. Podman auth only had `registry.dctlabsg.com:9002` entries (values not printed).
- `/var/home/core/goalie` is not a git repository; local tracked repo `/home/donomarchym/Work/goalie` was at HEAD `40448e41a2711890d2a8a4ce6293894c20a6a2a7` with only pre-existing untracked report files.

## Backups

Private backup directory `/var/home/core/.local/share/goalie/backup-quadlet-20261219` created with mode `700`; files mode `600`:

- `goalie-app.service` (old hand-written unit)
- `goalie-postgres.service` (old hand-written unit)
- `prod.env`
- `postgres.env`
- `goalie-postgres-inspect.json`
- `goalie-db-20261219.dump` (pg_dump custom format, size `118751` bytes, sha256 `df522dad39de6fb0ce433172cac1dd0c8a0468019afe12b6f59d0cac0fedbf16`, `pg_restore --list` lines `225`)

Commands:

```sh
umask 077
mkdir -p /var/home/core/.local/share/goalie/backup-quadlet-20261219
cp -a /var/home/core/.config/systemd/user/goalie-app.service /var/home/core/.config/systemd/user/goalie-postgres.service /var/home/core/.local/share/goalie/backup-quadlet-20261219/
cp -a /var/home/core/.local/share/goalie/prod.env /var/home/core/.local/share/goalie/postgres.env /var/home/core/.local/share/goalie/backup-quadlet-20261219/
podman inspect goalie-postgres > /var/home/core/.local/share/goalie/backup-quadlet-20261219/goalie-postgres-inspect.json
podman exec goalie-postgres sh -c 'PGPASSWORD="$POSTGRES_PASSWORD" pg_dump -U goalie -d goalie -Fc' > /var/home/core/.local/share/goalie/backup-quadlet-20261219/goalie-db-20261219.dump
chmod 600 /var/home/core/.local/share/goalie/backup-quadlet-20261219/*
```

`prod.env` and `postgres.env` were verified unchanged after cutover with `cmp` against their backups (`prod.env unchanged`, `postgres.env unchanged`).

## App image

The repo `Dockerfile` uses `dhi.io/bun:1.4.2-alpine3.23` bases. Pulling `dhi.io/bun:1.4.2-alpine3.23` without credentials failed: `authentication required`. Substituted the accessible pinned `docker.io/oven/bun:1.4.2-alpine` image at digest `sha256:d888c0ae6c86d7866ff10c5aafdd9077b36aee6455b33dd270fb93c0dd5cef6f` (local image ID `f04338f5c9aad643d58e841bcd91a9dd00d2bf503a8affceb455c80b5e93452d`; verified `bun 1.4.2` runs as uid `65532`). Pulling `docker.io/oven/bun:latest` was a test only and that image was removed afterward.

Temporary build context `/tmp/goalie-quadlet-build.j678FP` (mode 700, removed after build) contained `build/`, `migrations/`, `package.json`, `bun.lock`, `bunfig.toml`, `LICENSE` copied from `/var/home/core/goalie`, plus:

```dockerfile
FROM docker.io/oven/bun@sha256:d888c0ae6c86d7866ff10c5aafdd9077b36aee6455b33dd270fb93c0dd5cef6f AS deps
WORKDIR /app
COPY package.json bun.lock bunfig.toml ./
RUN bun install --frozen-lockfile --production --omit=peer

FROM docker.io/oven/bun@sha256:d888c0ae6c86d7866ff10c5aafdd9077b36aee6455b33dd270fb93c0dd5cef6f
WORKDIR /app
ENV HOST=0.0.0.0 PORT=4320 BUN_RUNTIME_TRANSPILER_CACHE_PATH=0
COPY --from=deps --chown=65532:65532 /app/node_modules ./node_modules
COPY --chown=65532:65532 build ./build
COPY --chown=65532:65532 package.json bunfig.toml LICENSE ./
COPY --chown=65532:65532 migrations ./migrations
USER 65532:65532
EXPOSE 4320
ENTRYPOINT []
CMD ["/usr/local/bin/bun", "--no-env-file", "node_modules/@react-router/serve/bin.cjs", "./build/server/index.js"]
```

Build command (in build context):

```sh
podman build --pull=never -t localhost/goalie-app:quadlet-20261219 .
```

Result:

- Tag: `localhost/goalie-app:quadlet-20261219`
- Image ID: `sha256:63d582c0c792722a0cc02ce001d70282969975ffca8119e3af1dd87fb63cccb3`
- Digest: `sha256:a3508dfc4d5aadb089d2eeb39c6555e13fc6aa79ddb25fe3b0b1d4f29572b6b7`
- User: `65532:65532` (non-root); Workdir `/app`
- Cmd: `/usr/local/bin/bun --no-env-file node_modules/@react-router/serve/bin.cjs ./build/server/index.js`
- Source artifacts copied from the live `/var/home/core/goalie/build` (built Dec 18 21:01); no host Bun runtime or live host bind mount is used by the running container.

## Runtime configuration prepared before cutover

Podman secret created from the existing private key file (content not printed):

```sh
podman secret create --replace goalie-openjev-api-key /var/home/core/.local/share/goalie/openjev-api-key
```

Secret list after cleanup: `qwen38-nvfp4-api-key` (pre-existing), `goalie-openjev-api-key` (`cd13a5402477f439038848641`).

New private env file `/var/home/core/.local/share/goalie/quadlet-app.env` (mode `600`) derived from `prod.env`. Only three keys differ (masked):

- `DATABASE_URL`: `postgresql://goalie:<redacted>@127.0.0.1:54339/goalie` -> `postgresql://goalie:<redacted>@127.0.0.1:5432/goalie`
- `HOST`: `127.0.0.1` -> `0.0.0.0`
- `OPENJEV_API_KEY_FILE`: `/var/home/core/.local/share/goalie/openjev-api-key` -> `/run/secrets/goalie-openjev-api-key`

All 20 keys match `prod.env`; `NODE_ENV=development` was deliberately preserved because `app/server/db.server.ts` enables verified TLS when `NODE_ENV=production`, while this Postgres has no TLS. `prod.env` and `postgres.env` remain unchanged, so the host MCP env path is intact.

Quadlet files (mode `600`, owner `core`):

`/var/home/core/.config/containers/systemd/goalie.pod`:

```ini
[Unit]
Description=Goalie pod (app and PostgreSQL)

[Pod]
PodName=goalie
PublishPort=127.0.0.1:4320:4320
PublishPort=127.0.0.1:54339:5432

[Install]
WantedBy=default.target
```

`/var/home/core/.config/containers/systemd/goalie-postgres.container`:

```ini
[Unit]
Description=Goalie PostgreSQL 18
After=network-online.target
Wants=network-online.target

[Container]
ContainerName=goalie-postgres
Image=docker.io/library/postgres:18.1
Pull=never
Pod=goalie.pod
EnvironmentFile=/var/home/core/.local/share/goalie/postgres.env
Volume=goalie-postgres-data:/var/lib/postgresql
HealthCmd=pg_isready -h 127.0.0.1 -U goalie -d goalie
HealthInterval=10s
HealthTimeout=5s
HealthRetries=5
HealthStartPeriod=20s
NoNewPrivileges=true

[Service]
Restart=on-failure
RestartSec=5
TimeoutStartSec=90
TimeoutStopSec=60

[Install]
WantedBy=default.target
```

`/var/home/core/.config/containers/systemd/goalie-app.container`:

```ini
[Unit]
Description=Goalie application
After=goalie-postgres.service
Wants=goalie-postgres.service
Requires=goalie-postgres.service

[Container]
ContainerName=goalie-app
Image=localhost/goalie-app:quadlet-20261219
Pull=never
Pod=goalie.pod
EnvironmentFile=/var/home/core/.local/share/goalie/quadlet-app.env
Secret=goalie-openjev-api-key,type=mount,mode=0600,uid=65532,gid=65532
NoNewPrivileges=true

[Service]
Restart=always
RestartSec=3
TimeoutStartSec=90
TimeoutStopSec=60
ExecStartPost=/usr/bin/timeout 60 /bin/sh -c 'until /usr/bin/curl --silent --fail --output /dev/null http://127.0.0.1:4320/health; do /usr/bin/sleep 1; done'

[Install]
WantedBy=default.target
```

## Cutover

Commands executed (in order):

```sh
systemctl --user stop goalie-app.service
systemctl --user stop goalie-postgres.service
systemctl --user disable goalie-app.service goalie-postgres.service
rm -f /var/home/core/.config/systemd/user/goalie-app.service /var/home/core/.config/systemd/user/goalie-postgres.service
systemctl --user daemon-reload
podman rm goalie-postgres
systemctl --user start goalie-pod.service
systemctl --user start goalie-postgres.service   # waited pg_isready: ready after 1s
systemctl --user start goalie-app.service
```

Notes:

- `podman rm goalie-postgres` removed only the stopped old container (no `-v`); `goalie-postgres-data` remained with the same mountpoint and `CreatedAt`.
- `daemon-reload` produced generated units under `/run/user/1000/systemd/generator/`:
  - `goalie-pod.service` (`ExecStartPre=podman pod create ... --publish 127.0.0.1:4320:4320 --publish 127.0.0.1:54339:5432 --name goalie`)
  - `goalie-postgres.service` (`--pod goalie`, `--env-file .../postgres.env`, `-v goalie-postgres-data:/var/lib/postgresql`)
  - `goalie-app.service` (`--pod goalie`, `--env-file .../quadlet-app.env`, `--secret goalie-openjev-api-key,type=mount,mode=0600,uid=65532,gid=65532`)
- Generated `goalie-app.service` has `Requires=goalie-postgres.service` and both containers have `BindsTo=goalie-pod.service`.

## After state and verification

Systemd:

- `is-enabled`: `goalie-pod.service goalie-postgres.service goalie-app.service` => `generated generated generated`
- `is-active`: all `active`
- `FragmentPath` for all three: `/run/user/1000/systemd/generator/goalie-*.service`; `SubState=running`; `NRestarts=0`
- `default.target.wants` symlinks exist under `/run/user/1000/systemd/generator/default.target.wants/` for `goalie-pod.service`, `goalie-postgres.service`, `goalie-app.service`
- Old files absent: `ls /var/home/core/.config/systemd/user/goalie*` => `No such file or directory`; no goalie symlinks remain in `/var/home/core/.config/systemd/user/default.target.wants/`
- `Linger=yes`

Pod/containers after cutover (IDs change across restart):

- Pod `goalie` Running; infra container `goalie-infra` (initial `85b11f8bccec`, after restart `87706c724b5e`) publishing `127.0.0.1:4320->4320/tcp, 127.0.0.1:54339->5432/tcp`
- `goalie-postgres`: `docker.io/library/postgres:18.1`, health `healthy`, mount `goalie-postgres-data -> /var/lib/postgresql RW`, same mountpoint `/var/home/core/.local/share/containers/storage/volumes/goalie-postgres-data/_data`
- `goalie-app`: `localhost/goalie-app:quadlet-20261219`, `Config.User=65532:65532`, secret mounted at `/run/secrets/goalie-openjev-api-key` mode `600`, uid/gid `65532:65532`, size 64 bytes; `podman top goalie-app user huser comm args` => `65532 589819 bun /usr/local/bin/bun --no-env-file node_modules/@react-router/serve/bin.cjs ./build/server/index.js`
- No host Bun Goalie process: `ps -eo pid,user,args | grep -F "/var/home/core/.local/bin/bun"` => `NO_HOST_BUN_GOALIE`

Endpoints:

- `GET http://127.0.0.1:4320/health` => `200 {"status":"ready"}`
- `GET https://aorus1.troodon-fort.ts.net:4320/health` => `200 {"status":"ready"}`
- `GET http://127.0.0.1:4320/livez` => `200 {"status":"alive"}`
- `GET https://aorus1.troodon-fort.ts.net:4320/livez` => `200 {"status":"alive"}`
- `GET http://127.0.0.1:4320/` => `302 location: /auth/login?returnTo=%2F`
- Login chain: `/auth/login?returnTo=%2F` => `302` to `https://aorus1.troodon-fort.ts.net:9444/oauth/v2/authorize?...` => `302` to `https://aorus1.troodon-fort.ts.net:9444/ui/v2/login/login?authRequest=...` => final `HTTP 200` at `https://aorus1.troodon-fort.ts.net:9444/ui/v2/login/loginname?requestId=...` with `<title>Welcome back!</title>` (new ZITADEL issuer `:9444`).
- Tailscale serve unchanged: `https://aorus1.troodon-fort.ts.net:4320` proxies to `http://127.0.0.1:4320`.

Data after cutover:

- Counts identical: `people=7`, `oidc_subject_bindings=6`, `simple_items=43`, `simple_goals=4`, `simple_workstreams=11`, `simple_updates=27`, `simple_adrs=1`, `simple_tags=8`
- OIDC issuers identical: `https://aorus1.troodon-fort.ts.net:9444 | 6`
- Chief person identical: `3abf3cae-7eeb-4fa7-bcd5-ea5c27134ee6 | chief-agent@example.test | editor`
- Databases unchanged: `goalie`, `goalie_pre_cutover`, `postgres`, `template0`, `template1`

## Lifecycle test (stop/start, no reboot)

```sh
systemctl --user stop goalie-app.service
systemctl --user stop goalie-postgres.service
systemctl --user stop goalie-pod.service
# verified: no goalie containers, no goalie pod, all three units inactive
systemctl --user start goalie-app.service   # dependency pull-up test
```

Result:

- Pod, postgres, app returned active; `is-enabled` still `generated` for all three.
- Health loopback ready within 1s; `/health` `200 {"status":"ready"}`; `/livez` `200 {"status":"alive"}`.
- Counts after restart identical (`7/6/43/4/11/27/1/8`).
- Login chain after restart final `HTTP 200` at ZITADEL login.
- `127.0.0.1:54339` listening; no host Bun Goalie process.

## MCP verification

Host MCP was invoked directly on aorus1 over SSH with the existing `prod.env` and Chief's person ID (`GOALIE_MCP_PERSON_ID=3abf3cae-7eeb-4fa7-bcd5-ea5c27134ee6`, the ID of Chief; the brief's “Chief” shorthand maps to this row). No secrets were printed.

```sh
cd /var/home/core/goalie && env GOALIE_MCP_PERSON_ID=3abf3cae-7eeb-4fa7-bcd5-ea5c27134ee6 \
  /var/home/core/.local/bin/node --env-file=/var/home/core/.local/share/goalie/prod.env --import tsx scripts/mcp.ts
```

Sent JSON-RPC `initialize`, `notifications/initialized`, then `tools/call identity`. Result:

```json
{"revision":215,"person":{"id":"3abf3cae-7eeb-4fa7-bcd5-ea5c27134ee6","name":"Chief","email":"chief-agent@example.test","role":"editor"}}
```

Host connection to PostgreSQL via `127.0.0.1:54339` works, and `/var/home/core/goalie` + `scripts/mcp.ts` remain intact.

## Pass/fail checklist

| Check | Result | Evidence |
|---|---|---|
| Rootless Podman Quadlet pod manages app + PostgreSQL | PASS | `goalie` pod Running with `goalie-infra`, `goalie-postgres`, `goalie-app`; generated units active/enabled |
| Quadlet files in `/var/home/core/.config/containers/systemd/` | PASS | `goalie.pod`, `goalie-postgres.container`, `goalie-app.container`, mode 600 |
| Linger=yes for core | PASS | `loginctl show-user core -p Linger` => `Linger=yes` |
| Generated units enabled under default.target | PASS | `is-enabled` => `generated`; generator `default.target.wants` symlinks present |
| Old hand-written units removed | PASS | files absent; no symlinks in `/var/home/core/.config/systemd/user/default.target.wants/` |
| App image pinned/local/non-root, not host Bun | PASS | `localhost/goalie-app:quadlet-20261219` ID `63d582c0c792…`, digest `a3508dfc…`, user `65532:65532`; no `/var/home/core/.local/bin/bun` process |
| Same volume and DB preserved | PASS | `goalie-postgres-data` -> `/var/lib/postgresql`; `goalie` and `goalie_pre_cutover` present; counts unchanged |
| App /health ready loopback + Tailscale | PASS | both `200 {"status":"ready"}` |
| /livez alive | PASS | `200 {"status":"alive"}` |
| Login redirect reaches new ZITADEL login HTTP 200 | PASS | final `200` at `:9444/ui/v2/login/loginname` (Welcome back!) |
| OIDC bindings all new issuer | PASS | `https://aorus1.troodon-fort.ts.net:9444 \| 6` |
| Chief editor person intact | PASS | row `3abf3cae-... \| chief-agent@example.test \| editor` |
| Full stop/start cycle healthy | PASS | stopped all; started via app unit; health ready 1s; counts/login unchanged |
| Host MCP over SSH works, Chief role=editor | PASS | identity tool returned revision 215, role editor |
| Shared ZITADEL untouched | PASS | units active, same ActiveEnterTimestamp/StartedAt, ports listening; no changes made |
| Old WSL stack untouched | PASS (no changes) / content health NOT VERIFIED | laptop listeners still present on 4310/5558/54329; no touches made |
| No secrets in report/command line | PASS | env values masked; secret mounted via Podman secret, never printed |
| Backup exists private | PASS | backup dir 700, dump 600 sha256 `df522d…`, 225 restore-list lines |

## Skipped items

- `aorus1` reboot not run (not approved; would disrupt co-located services).
- Real owner UI login not performed (no owner credentials).
- Repository `Dockerfile` not built because `dhi.io` bases require credentials; used pinned `docker.io/oven/bun@sha256:d888c0ae…` instead.
- `pi mcp list` on the laptop not run because nono denied access to `/home/donomarchym/.pi/agent` (`EACCES`); host MCP launcher was tested directly over SSH instead.
- `pg_dump` restore not exercised; backup verified only with `pg_restore --list`.
- Goalie automated test suite not run (host deployment change only; no source edits).
- Test-pulled `docker.io/oven/bun:latest` image was removed; unused test Podman secret was removed.

## NOT VERIFIED (with reasons)

- Reboot persistence / cold boot startup order: reboot not run (owner did not approve; co-located services). Unit enablement (`generated`, default.target wants) and full stop/start dependency pull-up were verified, but a real boot was not observed.
- Real owner browser login/session creation: no owner credentials used; only unauthenticated redirect chain to ZITADEL login HTTP 200 was observed.
- Content-level health of old WSL Goalie on laptop: listeners observed bound on `127.0.0.1:4310/5558/54329`, but sandbox `curl` failed (`Failed to connect`). No WSL changes were made.
- Dockerfile build from `dhi.io` images: blocked by missing credentials (`authentication required`), substituted with pinned `oven/bun` runtime plus current build artifacts.

## Safety deviations

None beyond documented choices: used pinned alternative runtime image because repo Dockerfile base was inaccessible; created Podman secret copy from existing private key file (original file untouched); removed old stopped container without `-v` to preserve named volume; removed unused test image `oven/bun:latest`; kept local tracked repo untouched.

## Blockers

None.
