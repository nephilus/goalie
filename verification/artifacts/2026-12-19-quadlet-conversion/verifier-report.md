# Independent verification: Goalie aorus1 Quadlet conversion (2026-12-19)

## Goal and finish condition

Verify read-only that the owner-approved Goalie Quadlet conversion on aorus1 (rootless Podman pod managed by Quadlet, Goalie app + PostgreSQL together, shared ZITADEL separate and untouched, old hand-written units removed, existing volume/DB/OIDC/Chief/MCP/Tailscale preserved, no reboot) matches the executor report at `verify-goalie-quadlet-20261219.md`. Artifact: this independent PASS/FAIL verdict with exact commands and outputs. No repo edits except this report, no commits, no host mutations.

## Checklist

### 1. Executor report and local repo state

Commands:

```sh
cd /home/donomarchym/Work/goalie && git rev-parse HEAD && git status --short && git diff --stat
ls -la verify-goalie-quadlet-*.md
grep -nEi 'password|secret|token|api[_-]?key|BEGIN PRIVATE|postgresql://[^<]' verify-goalie-quadlet-20261219.md
```

Output (excerpt):

```text
40448e41a2711890d2a8a4ce6293894c20a6a2a7
?? verify-goalie-devcontainer-20261219.md
?? verify-goalie-host-launch-proof-20261219.md
?? verify-goalie-pstack-20261219-r2.md
?? verify-goalie-pstack-20261219.md
?? verify-goalie-quadlet-20261219.md
--- diff ---
-rw-r--r-- 1 donomarchym donomarchym 21194 Dec 19 05:26 verify-goalie-quadlet-20261219.md
```

- Executor report exists, untracked, readable; no tracked repo changes (`git diff --stat` empty); HEAD matches report.
- Secret scan hits were only key names, masked `postgresql://goalie:<redacted>@...`, file paths, Podman secret name = `goalie-openjev-api-key`, its Podman secret ID `cd13a5402477f439038848641`, and a `PGPASSWORD="$POSTGRES_PASSWORD"` shell reference. No secret values printed in report.

Result: PASS.

### 2. Quadlet files, old unit removal, generated units, linger

Command (noninteractive `ssh -o BatchMode=yes aorus1` as `core`; same wrapper for all remote checks below):

```sh
ls -la /var/home/core/.config/containers/systemd/
cat /var/home/core/.config/containers/systemd/goalie.pod goalie-app.container goalie-postgres.container
ls -la /var/home/core/.config/systemd/user/goalie*
ls -la /var/home/core/.config/systemd/user/default.target.wants/ | grep -i goalie
loginctl show-user core -p Linger
ls -la /run/user/1000/systemd/generator/goalie* /run/user/1000/systemd/generator/default.target.wants/
systemctl --user is-enabled goalie-pod.service goalie-postgres.service goalie-app.service
systemctl --user is-active goalie-pod.service goalie-postgres.service goalie-app.service
systemctl --user show goalie-pod.service goalie-postgres.service goalie-app.service -p Id,FragmentPath,ActiveState,SubState,UnitFileState,Requires,Wants,BindsTo,After,ExecStart,ExecStartPre,ExecStartPost,NRestarts,ActiveEnterTimestamp --no-pager
```

Output (key excerpts):

```text
-rw-------. 1 core core  667 Dec 18 21:25 goalie-app.container
-rw-------. 1 core core  579 Dec 18 21:25 goalie-postgres.container
-rw-------. 1 core core  173 Dec 18 21:25 goalie.pod
...
ls: cannot access '/var/home/core/.config/systemd/user/goalie*': No such file or directory
old_symlink_grep_rc=1
Linger=yes
-rw-r--r--. 1 core core 1551 ... /run/user/1000/systemd/generator/goalie-app.service
-rw-r--r--. 1 core core 1044 ... /run/user/1000/systemd/generator/goalie-pod.service
-rw-r--r--. 1 core core 1609 ... /run/user/1000/systemd/generator/goalie-postgres.service
... generator/default.target.wants/goalie-app.service -> ../goalie-app.service
... generator/default.target.wants/goalie-pod.service -> ../goalie-pod.service
... generator/default.target.wants/goalie-postgres.service -> ../goalie-postgres.service
generated / generated / generated
active / active / active
```

Unit relations and persistence evidence:

- `goalie-pod.service`: `FragmentPath=/run/user/1000/systemd/generator/goalie-pod.service`, `UnitFileState=generated`, `ActiveState=active`, `NRestarts=0`; `Wants=goalie-postgres.service goalie-app.service`; ExecStartPre `podman pod create ... --publish 127.0.0.1:4320:4320 --publish 127.0.0.1:54339:5432 --infra-name goalie-infra --name goalie`; ExecStart `podman pod start goalie`.
- `goalie-postgres.service`: active/generated; `BindsTo=goalie-pod.service`, `After=... goalie-pod.service ...`; ExecStart `podman run ... -v goalie-postgres-data:/var/lib/postgresql --env-file /var/home/core/.local/share/goalie/postgres.env --health-cmd pg_isready ... --pod goalie docker.io/library/postgres:18.1`.
- `goalie-app.service`: active/generated; `Requires=basic.target goalie-postgres.service app.slice`, `Wants=podman-user-wait-network-online.service goalie-postgres.service`, `BindsTo=goalie-pod.service`, `After=goalie-postgres.service ... goalie-pod.service ...`; ExecStart `podman run ... --env-file /var/home/core/.local/share/goalie/quadlet-app.env --secret goalie-openjev-api-key,type=mount,mode=0600,uid=65532,gid=65532 --pod goalie localhost/goalie-app:quadlet-20261219`; ExecStartPost health wait exited status=0.
- Quadlet file contents match report; only `EnvironmentFile=` and `Secret=` references, no embedded secret values. Permissions 600 core:core.
- Old hand-written units and old default.target.wants symlinks absent.
- Boot persistence evidence: `Linger=yes`, generated `default.target.wants` symlinks for all three units, `is-enabled` => `generated`.
- Actual reboot/cold-boot startup order: NOT VERIFIED (no reboot approved; not run).

Result: PASS (boot persistence mechanically evidenced; reboot NOT VERIFIED).

### 3. Pod, containers, image, user, volume, host process

Commands:

```sh
podman pod ps
podman ps -a --format "table {{.ID}} {{.Names}} {{.Image}} {{.Status}} {{.PodName}} {{.Ports}}"
podman inspect goalie-app --format "ID={{.Id}} Image={{.ImageName}} ImageID={{.Image}} User={{.Config.User}} Cmd={{.Config.Cmd}} Entrypoint={{.Config.Entrypoint}} Mounts={{range .Mounts}}{{.Type}}:{{.Source}}:{{.Destination}} {{end}}"
podman inspect goalie-postgres --format "ID={{.Id}} Image={{.ImageName}} ImageID={{.Image}} Health={{.State.Health.Status}} Mounts={{range .Mounts}}{{.Type}}:{{.Name}}:{{.Source}}:{{.Destination}} {{end}}"
podman image inspect localhost/goalie-app:quadlet-20261219 --format "ID={{.Id}} Digest={{.Digest}} User={{.Config.User}}"
podman volume inspect goalie-postgres-data --format "{{.Name}} {{.Driver}} {{.Mountpoint}} {{.CreatedAt}}"
podman top goalie-app user huser comm args
podman inspect goalie-infra --format "{{.Id}} {{.State.Status}} {{.HostConfig.PortBindings}} {{.NetworkSettings.Ports}}"
ps -eo pid,user,args | grep -F "/var/home/core/.local/bin/bun" | grep -v grep || echo NO_HOST_BUN_GOALIE
podman inspect goalie-app --format 'Mounts={{json .Mounts}} Binds={{json .HostConfig.Binds}}'
podman exec goalie-app ls -la /run/secrets/
podman exec goalie-app stat -c '%a %u:%g %s %n' /run/secrets/goalie-openjev-api-key
```

Output (key excerpts):

```text
POD ID        NAME        STATUS      CREATED         INFRA ID      # OF CONTAINERS
3e15058fa742  goalie      Running     45 minutes ago  87706c724b5e  3
...
87706c724b5e  goalie-infra      Up 45 minutes            goalie      127.0.0.1:4320->4320/tcp, 127.0.0.1:54339->5432/tcp
73eb6f0d79f9  goalie-postgres   docker.io/library/postgres:18.1  Up 45 minutes (healthy)  goalie
712125b776e3  goalie-app        localhost/goalie-app:quadlet-20261219  Up 45 minutes        goalie
ID=712125b776e3b3e8c367a760716b9ebd734ac5c49bca594924d756bfd7f907b8 Image=localhost/goalie-app:quadlet-20261219 ImageID=63d582c0c792722a0cc02ce001d70282969975ffca8119e3af1dd87fb63cccb3 User=65532:65532 Cmd=[/usr/local/bin/bun --no-env-file node_modules/@react-router/serve/bin.cjs ./build/server/index.js] Entrypoint=[] Mounts=
ID=73eb6f0d79f9bc8227ad24ece5bbfdabdb2312c6bbe9d94f4d699d241c79ba8a Image=docker.io/library/postgres:18.1 ImageID=ae1a6a12d1a7a082e4140f9e567a9765229b88bf686b974781233f03076edf89 Health=healthy Mounts=volume:goalie-postgres-data:/var/home/core/.local/share/containers/storage/volumes/goalie-postgres-data/_data:/var/lib/postgresql 
ID=63d582c0c792722a0cc02ce001d70282969975ffca8119e3af1dd87fb63cccb3 Digest=sha256:a3508dfc4d5aadb089d2eeb39c6555e13fc6aa79ddb25fe3b0b1d4f29572b6b7 User=65532:65532
goalie-postgres-data local /var/home/core/.local/share/containers/storage/volumes/goalie-postgres-data/_data 2026-12-18 21:03:04.846311896 +0000 UTC
USER        HUSER       COMMAND     COMMAND
65532       589819      bun         /usr/local/bin/bun --no-env-file node_modules/@react-router/serve/bin.cjs ./build/server/index.js
87706c724b5e... running map[4320/tcp:[{127.0.0.1 4320}] 5432/tcp:[{127.0.0.1 54339}]] map[4320/tcp:[{127.0.0.1 4320}] 5432/tcp:[{127.0.0.1 54339}]]
NO_HOST_BUN_GOALIE
Mounts=[] Binds=[]
-rw------- 1 65532 65532 64 Dec 18 21:26 /run/secrets/goalie-openjev-api-key
600 65532:65532 64 /run/secrets/goalie-openjev-api-key
```

Rootless confirmed: `podman info --format 'rootless={{.Host.Security.Rootless}}'` => `rootless=true`.

- Pod `goalie` Running; infra publishes `127.0.0.1:4320->4320` and `127.0.0.1:54339->5432`.
- `goalie-postgres` and `goalie-app` Up; postgres `(healthy)`.
- App container name/image/ID/user exact: `localhost/goalie-app:quadlet-20261219`, image ID `sha256:63d582c0c792722a0cc02ce001d70282969975ffca8119e3af1dd87fb63cccb3`, image user `65532:65532`, container user `65532`.
- No host bun Goalie process (`NO_HOST_BUN_GOALIE`).
- App has no host bind mounts (`Mounts=[]`, `Binds=[]`); code is from image build, secret mounted read-only inside container as uid/gid 65532 mode 600, 64 bytes, contents not printed.
- Named volume `goalie-postgres-data` attached to postgres at `/var/lib/postgresql` with mountpoint `/var/home/core/.local/share/containers/storage/volumes/goalie-postgres-data/_data`, `CreatedAt 2026-12-18 21:03:04.846311896 +0000 UTC`.
- Databases present: `goalie`, `goalie_pre_cutover`, `postgres`, `template0`, `template1`.

Result: PASS.

### 4. Database counts and Chief identity

Commands (all read-only SELECT via `podman exec goalie-postgres ... psql -At -c` using `$POSTGRES_PASSWORD` inside container; no secrets printed):

```sh
podman exec goalie-postgres sh -c 'PGPASSWORD="$POSTGRES_PASSWORD" psql -U goalie -d goalie -At -c "SELECT ... counts ..."'
podman exec goalie-postgres sh -c 'PGPASSWORD="$POSTGRES_PASSWORD" psql -U goalie -d goalie -At -c "SELECT issuer, count(*) FROM oidc_subject_bindings GROUP BY issuer ORDER BY issuer;"'
podman exec goalie-postgres sh -c 'PGPASSWORD="$POSTGRES_PASSWORD" psql -U goalie -d goalie -At -c "SELECT id, email, role FROM people WHERE id = '\''3abf3cae-7eeb-4fa7-bcd5-ea5c27134ee6'\'';"'
```

Output:

```text
oidc_subject_bindings|6
people|7
simple_adrs|1
simple_goals|4
simple_items|43
simple_tags|8
simple_updates|27
simple_workstreams|11
https://aorus1.troodon-fort.ts.net:9444|6
3abf3cae-7eeb-4fa7-bcd5-ea5c27134ee6|chief-agent@example.test|editor
```

All expected counts match exactly; all 6 OIDC bindings use issuer `https://aorus1.troodon-fort.ts.net:9444`; Chief person role `editor` intact. Queries were SELECT-only.

Result: PASS.

### 5. Endpoints and ZITADEL login redirect chain

Commands:

```sh
curl -sS -m 10 -o - -w "\nHTTP=%{http_code}\n" http://127.0.0.1:4320/health
curl -sS -m 10 -o - -w "\nHTTP=%{http_code}\n" http://127.0.0.1:4320/livez
curl -sS -m 10 -o - -w "\nHTTP=%{http_code}\n" https://aorus1.troodon-fort.ts.net:4320/health
curl -sS -m 10 -o - -w "\nHTTP=%{http_code}\n" https://aorus1.troodon-fort.ts.net:4320/livez
curl -sS -m 10 -D - -o /dev/null http://127.0.0.1:4320/
curl -sS -m 10 -D - -o /dev/null https://aorus1.troodon-fort.ts.net:4320/
curl -sS -m 15 -L --max-redirs 5 -D - -o /tmp/verifier-login-final.html -w "\nFINAL_CODE=%{http_code} FINAL_URL=%{url_effective}\n" 'https://aorus1.troodon-fort.ts.net:4320/auth/login?returnTo=%2F'
grep -o "<title>[^<]*</title>" /tmp/verifier-login-final.html | head -1; rm -f /tmp/verifier-login-final.html
```

Output (auth parameters and cookies redacted):

```text
{"status":"ready"}
HTTP=200
{"status":"alive"}
HTTP=200
{"status":"ready"}
HTTP=200
{"status":"alive"}
HTTP=200
HTTP/1.1 302 Found
location: /auth/login?returnTo=%2F
HTTP/2 302
location: /auth/login?returnTo=%2F
--- login chain ---
HTTP/2 302 ... location: https://aorus1.troodon-fort.ts.net:9444/oauth/v2/authorize?... (oauth params redacted)
HTTP/2 302 ... location: https://aorus1.troodon-fort.ts.net:9444/ui/v2/login/login?authRequest=<redacted>
HTTP/2 307 ... location: https://aorus1.troodon-fort.ts.net:9444/ui/v2/login/loginname?requestId=<redacted>
HTTP/2 200 ...
FINAL_CODE=200 FINAL_URL=https://aorus1.troodon-fort.ts.net:9444/ui/v2/login/loginname?requestId=<redacted>
<title>Welcome back!</title>
```

Loopback and Tailscale `/health=ready`, `/livez=alive`; `/` 302 to auth login; login chain terminates at new ZITADEL `:9444` login page HTTP 200.

Real owner browser login/session creation: NOT VERIFIED (no owner credentials used or attempted; no owner login attempted).

Result: PASS.

### 6. Host MCP over SSH and laptop mcp.json

Command (JSON-RPC over stdio; env file sourced by node `--env-file`, no secret values printed):

```sh
cd /var/home/core/goalie
{ printf '%s\n' '{"jsonrpc":"2.0","id":1,"method":"initialize","params":{"protocolVersion":"2024-11-05","capabilities":{},"clientInfo":{"name":"verifier","version":"1"}}}'; sleep 1; printf '%s\n' '{"jsonrpc":"2.0","method":"notifications/initialized"}'; sleep 1; printf '%s\n' '{"jsonrpc":"2.0","id":2,"method":"tools/call","params":{"name":"identity","arguments":{}}}'; sleep 12; } | env GOALIE_MCP_PERSON_ID=3abf3cae-7eeb-4fa7-bcd5-ea5c27134ee6 timeout 30 /var/home/core/.local/bin/node --env-file=/var/home/core/.local/share/goalie/prod.env --import tsx scripts/mcp.ts
```

Output:

```text
{"result":{"protocolVersion":"2024-11-05","capabilities":{"tools":{"listChanged":true}},"serverInfo":{"name":"goalie-work","version":"1.0.0"}},"jsonrpc":"2.0","id":1}
{"result":{"content":[{"type":"text","text":"{\"revision\":215,\"person\":{\"id\":\"3abf3cae-7eeb-4fa7-bcd5-ea5c27134ee6\",\"name\":\"Chief\",\"email\":\"chief-agent@example.test\",\"role\":\"editor\"}}"}],"structuredContent":{"revision":215,"person":{"id":"3abf3cae-7eeb-4fa7-bcd5-ea5c27134ee6","name":"Chief","email":"chief-agent@example.test","role":"editor"}}},"jsonrpc":"2.0","id":2}
MCP_EXIT=0
```

MCP identity works over SSH, returns Chief with role `editor`, revision `215` (>= 215).

Laptop MCP config check:

```sh
ls -la /home/donomarchym/.pi/agent/mcp.json
grep -n -A8 -i goalie /home/donomarchym/.pi/agent/mcp.json
```

Output:

```text
-rw------- 1 donomarchym donomarchym 681 Dec 19 05:17 /home/donomarchym/.pi/agent/mcp.json
grep: /home/donomarchym/.pi/agent/mcp.json: Operation not permitted
```

- Host MCP over SSH: PASS.
- Laptop `~/.pi/agent/mcp.json` containing goalie SSH config: NOT VERIFIED. Exact denial: nono `Operation not permitted` on grep; sandbox profile not changed.

### 7. Preservation: backups, env files, shared ZITADEL, WSL, containers, volumes, secrets

Commands:

```sh
stat -c "%a %U:%G %n" /var/home/core/.local/share/goalie/backup-quadlet-20261219
ls -la /var/home/core/.local/share/goalie/backup-quadlet-20261219/
stat -c "%a %n" /var/home/core/.local/share/goalie/backup-quadlet-20261219/*
stat -c "%a %U:%G %n" /var/home/core/.local/share/goalie/prod.env /var/home/core/.local/share/goalie/postgres.env /var/home/core/.local/share/goalie/quadlet-app.env
cmp -s /var/home/core/.local/share/goalie/prod.env /var/home/core/.local/share/goalie/backup-quadlet-20261219/prod.env && echo "prod.env unchanged"
cmp -s /var/home/core/.local/share/goalie/postgres.env /var/home/core/.local/share/goalie/backup-quadlet-20261219/postgres.env && echo "postgres.env unchanged"
sha256sum /var/home/core/.local/share/goalie/backup-quadlet-20261219/goalie-db-20261219.dump
systemctl --user is-active dctlab-shared-auth-db.service dctlab-shared-auth-api.service dctlab-shared-auth-login.service
systemctl --user show dctlab-shared-auth-db.service dctlab-shared-auth-api.service dctlab-shared-auth-login.service -p Id,FragmentPath,ActiveState,ActiveEnterTimestamp,ExecMainStartTimestamp,MainPID --no-pager
podman inspect dctlab-shared-auth-db dctlab-shared-auth-api dctlab-shared-auth-login --format "{{.Name}} {{.State.Status}} {{.State.StartedAt}} {{.Id}}"
ss -ltnp | grep -E ":(4320|54339|54488|8088|3008|9444)\b"
tailscale serve status
podman secret ls
podman ps -a --format '{{.Names}} {{.Status}} {{.PodName}}'
```

Output (keys):

```text
700 core:core /var/home/core/.local/share/goalie/backup-quadlet-20261219
-rw-------. 1 core core    774 Dec 18 21:03 goalie-app.service
-rw-------. 1 core core 118751 Dec 18 21:25 goalie-db-20261219.dump
-rw-------. 1 core core  14943 Dec 18 21:25 goalie-postgres-inspect.json
-rw-------. 1 core core    513 Dec 18 21:03 goalie-postgres.service
-rw-------. 1 core core    107 Dec 18 21:01 postgres.env
-rw-------. 1 core core    752 Dec 18 21:01 prod.env
600 goalie-app.service ... all backup files 600
600 core:core prod.env / postgres.env / quadlet-app.env
prod.env unchanged
postgres.env unchanged
df522dad39de6fb0ce433172cac1dd0c8a0468019afe12b6f59d0cac0fedbf16  .../goalie-db-20261219.dump
active / active / active
ActiveEnterTimestamp dctlab-shared-auth-db = Fri 2026-12-18 21:01:17 UTC
ActiveEnterTimestamp dctlab-shared-auth-api = Fri 2026-12-18 21:01:18 UTC
ActiveEnterTimestamp dctlab-shared-auth-login = Fri 2026-12-18 21:01:19 UTC
ExecMainStartTimestamp = 21:01:15 / 21:01:17 / 21:01:18 UTC
dctlab-shared-auth-db running 2026-12-18 21:01:15.843991374 +0000 UTC ab587aa5...
dctlab-shared-auth-api running 2026-12-18 21:01:17.20367066 +0000 UTC b133e3af...
dctlab-shared-auth-login running 2026-12-18 21:01:18.254090736 +0000 UTC 7f923814...
LISTEN 127.0.0.1:8088, 127.0.0.1:4320, 127.0.0.1:3008, 100.78.65.107%tailscale0:9444, 100.78.65.107%tailscale0:4320, 127.0.0.1:54339, 127.0.0.1:54488
https://aorus1.troodon-fort.ts.net:4320 (tailnet only)
|-- / proxy http://127.0.0.1:4320
https://aorus1.troodon-fort.ts.net:9444 (tailnet only)
|-- /            proxy http://127.0.0.1:8088
|-- /ui/v2/login proxy http://127.0.0.1:3008/ui/v2/login
cd13a5402477f439038848641  goalie-openjev-api-key  file  2 months ago  46 minutes ago
241519bc6a2e3f6c8e1df382b  qwen38-nvfp4-api-key    file  2 months ago  2 months ago
(all containers Up: bz_*, strata, clef-flash-nvfp4, rustdesk-hbbs/hbbr, dctlab-shared-auth-db/api/login, goalie-infra/postgres/app)
```

- Backups exist with directory mode 700 and all files 600; dump sha256 and size match report.
- `prod.env` and `postgres.env` unchanged vs backups (mode 600); `quadlet-app.env` mode 600.
- Shared ZITADEL units active, `ActiveEnterTimestamp` 21:01:17-21:01:19 UTC unchanged vs report before-state; containers StartedAt 21:01:15/17/18 UTC; ports 9444/54488/8088/3008 listening. No shared ZITADEL mutation observed.
- Old WSL stack on laptop: listeners still present on `127.0.0.1:4310`, `127.0.0.1:5558`, `127.0.0.1:54329` (`ss -ltn`); no WSL changes made by verifier; content-level health NOT VERIFIED.
- No stale old `goalie-postgres` container; container list matches expected host services plus new goalie pod.
- Volume `goalie-postgres-data` exists with original `CreatedAt 2026-12-18 21:03:04.846311896 +0000 UTC` and DB intact. No evidence of volume removal/pruning; historical execution of a prune command cannot be proven from current state (report states none was run and executor used `podman rm` without `-v`). Marked inferred/no-prune evidence.
- No secrets embedded in Quadlet files or executor report; unit files reference env files/secrets only.

Result: PASS.

### 8. Lifecycle test evidence and reboot persistence

Read-only observations:

```text
ActiveEnterTimestamp:
  goalie-pod.service      Fri 2026-12-18 21:26:02 UTC
  goalie-postgres.service Fri 2026-12-18 21:26:02 UTC
  goalie-app.service      Fri 2026-12-18 21:26:03 UTC
NRestarts=0 for all three
Pod/containers Up ~45 minutes at check time
```

- Executor report documents stop of app/postgres/pod, then `systemctl --user start goalie-app.service` dependency pull-up, with health and DB counts verified.
- Current unit timestamps show all three units entered active within 1 second at 21:26:02-03 UTC with zero restarts, and current health/counts/login chain are healthy; consistent with the reported lifecycle test.
- Lifecycle stop/start was not re-run by this verifier (read-only instruction; destructive lifecycle commands skipped).
- Reboot persistence / cold boot startup order: NOT VERIFIED (reboot not approved and not run).

Result: PASS for current-state consistency; lifecycle not independently re-run; reboot NOT VERIFIED.

## Skipped / NOT VERIFIED items

1. Reboot persistence and cold-boot ordering: NOT VERIFIED. Reason: no reboot approved; would disrupt co-located services. Mitigation observed: `Linger=yes`, generated `default.target.wants` symlinks, active/enabled units, dependency pull-up evidence.
2. Real owner browser login/session creation: NOT VERIFIED. Reason: no owner credentials used/attempted; only unauthenticated redirect chain to ZITADEL login HTTP 200 was verified.
3. Laptop `~/.pi/agent/mcp.json` contains goalie SSH config: NOT VERIFIED. Exact denial: `grep: /home/donomarchym/.pi/agent/mcp.json: Operation not permitted` (nono); profile not changed. File exists 681 bytes mode 600. Host MCP over SSH itself passed.
4. Stop/start lifecycle test independently re-executed: NOT VERIFIED. Reason: verifier is read-only; current timestamps/state consistent with report.
5. Old WSL Goalie content-level health: NOT VERIFIED. Reason: only laptop listener state read-only verified (`127.0.0.1:4310/5558/54329` bound); no WSL access/mutation.
6. Executor's Dockerfile build substitution (`dhi.io` auth required, pinned `oven/bun` digest used): accepted as documented in executor report; not re-run (read-only, no builds on host). Running app image ID/user match required spec.
7. `pg_dump` restore exercise: not performed; backup file existence, mode, size, sha256 verified only (restore not required by checklist).
8. Historical proof that `podman volume prune` was never run: cannot be verified from current state; evidence is volume exists with original CreatedAt, `goalie` DB intact, expected volumes present, executor report states no prune and `podman rm` without `-v`.

## Blockers

None.
VERDICT: PASS
