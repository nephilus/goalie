#!/usr/bin/env bash
set -euo pipefail
umask 077

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
ROOT="$(cd "$SCRIPT_DIR/../../../.." && pwd)"
cd "$ROOT"

PROG="verify-goalie"
DEX_IMAGE="registry-1.docker.io/dexidp/dex@sha256:8499afd690c437f52301efd2b05b2455da5bd2dfc20332cd697dc9937f808462"
RESERVED_PORTS=(4310 4320 5558 54329 54339)

TMP_DIR=""
INST_REL=""
INST_ABS=""
LAUNCH_SERVICES_STARTED=0
LAUNCH_PG_NAME=""

usage() {
  cat <<'EOF'
Usage: verify-goalie.sh <command> [options]

Commands:
  launch  --instance-dir <isolated path> --app-port <port> --dex-port <port> --db-port <port> [--variant demo|blank]
          Fail-closed isolated Goalie launch (local:setup, Dex, pg0, migrate, seed, app) and readiness wait.
  doctor  --base-url http://127.0.0.1:<port> [--instance-dir <isolated path>]
          Read-only readiness, auth-boundary, method-guard, permission, and owned-process checks.
  drive   --base-url http://127.0.0.1:<port> --feature health-auth --out <evidence dir>
          Read-only mapped user/HTTP path; writes raw headers, bodies, and summary outside the instance dir.
  cleanup --instance-dir <isolated path>
          Stop owned app, pg0 supervisor/database, and named Dex container; remove only the owned instance dir.

Allowed --instance-dir values: .local/verify-goalie-*, .local/adr-ui-acceptance-*, .local/workstream-acceptance-*.
Never use .local/dev or live ports 4310, 5558, 54329, 4320, 54339.
EOF
}

die() { printf 'FAIL: %s\n' "$*" >&2; exit 1; }
pass() { printf 'PASS: %s\n' "$*"; }
info() { printf 'INFO: %s\n' "$*"; }

cleanup_tmp() {
  if [[ -n "${TMP_DIR:-}" && -d "$TMP_DIR" ]]; then rm -rf -- "$TMP_DIR"; fi
}

on_exit() {
  local rc=$?
  if [[ $rc -ne 0 && "${LAUNCH_SERVICES_STARTED:-0}" -eq 1 && -n "${INST_REL:-}" && -n "${INST_ABS:-}" ]]; then
    printf 'INFO: launch failed; stopping only the services this helper started (logs retained under %s)\n' "$INST_REL" >&2
    stop_services_only "$INST_REL" "$INST_ABS" "${LAUNCH_PG_NAME:-}" || true
  fi
  cleanup_tmp
}
trap on_exit EXIT

slug_of() {
  local base
  base="$(basename "$1")"
  printf '%s' "$base" | tr -c 'A-Za-z0-9_-' '-'
}

resolve_instance_rel() {
  local rel="$1"
  if [[ -z "$rel" ]]; then die "--instance-dir is required"; fi
  if [[ "$rel" == ".local/dev" || "$rel" == ".local/dev/"* ]]; then die "refusing live workspace instance $rel"; fi
  if [[ "$rel" == /* || "$rel" == *".."* || "$rel" == *"//"* ]]; then die "invalid --instance-dir: use a direct ignored child under .local/"; fi
  if [[ ! "$rel" =~ ^\.local/(verify-goalie|adr-ui-acceptance|workstream-acceptance)-[A-Za-z0-9._-]+$ ]]; then
    die "--instance-dir must match .local/verify-goalie-*, .local/adr-ui-acceptance-*, or .local/workstream-acceptance-* (never .local/dev)"
  fi
  if [[ -L "$ROOT/.local" || -L "$ROOT/$rel" ]]; then die "refusing symlink instance path: $rel"; fi
  INST_REL="$rel"
  INST_ABS="$ROOT/$rel"
}

validate_port() {
  local name="$1" value="$2"
  [[ "$value" =~ ^[0-9]+$ ]] || die "$name must be an integer port"
  (( value >= 1024 && value <= 65535 )) || die "$name must be between 1024 and 65535"
}

port_is_reserved() {
  local port="$1" p
  for p in "${RESERVED_PORTS[@]}"; do
    [[ "$port" == "$p" ]] && return 0
  done
  return 1
}

listener_on_port() {
  local port="$1"
  command -v ss >/dev/null 2>&1 || return 1
  ss -ltn 2>/dev/null | awk 'NR > 1 {print $4}' | grep -Eq "[:.]${port}$"
}

validate_base_url() {
  local value="${1%/}" port
  [[ "$value" =~ ^http://127\.0\.0\.1:([0-9]+)$ ]] || die "--base-url must be an explicit loopback origin http://127.0.0.1:<port>"
  port="${BASH_REMATCH[1]}"
  validate_port "--base-url port" "$port"
  BASE_URL="$value"
}

header_value() {
  local file="$1" name
  name="$(printf '%s' "$2" | tr '[:upper:]' '[:lower:]')"
  awk -v target="$name" '
    { line = tolower($0) }
    index(line, target ":") == 1 {
      sub(/^[^:]*:[[:space:]]*/, "", $0);
      gsub(/\r$/, "", $0);
      print;
      exit
    }
  ' "$file"
}

http_fetch() {
  local method="$1" url="$2" timeout="$3" headers="$4" body="$5"
  shift 5
  local err code
  err="$(mktemp)"
  : > "$headers"
  : > "$body"
  if code="$(curl -sS -m "$timeout" -X "$method" -D "$headers" -o "$body" -w '%{http_code}' "$@" "$url" 2>"$err")"; then
    rm -f "$err"
    printf '%s' "$code"
    return 0
  fi
  if [[ -n "${HTTP_PROXY:-}${http_proxy:-}" ]]; then
    : > "$headers"
    : > "$body"
    if code="$(curl -sS -m "$timeout" --noproxy '' -X "$method" -D "$headers" -o "$body" -w '%{http_code}' "$@" "$url" 2>"$err")"; then
      rm -f "$err"
      printf '%s' "$code"
      return 0
    fi
  fi
  cat "$err" >&2
  rm -f "$err"
  return 1
}

json_field_equals() {
  node -e '
    const fs = require("fs");
    try {
      const value = JSON.parse(fs.readFileSync(process.argv[1], "utf8"));
      if (value[process.argv[2]] !== process.argv[3]) process.exit(1);
    } catch { process.exit(1); }
  ' "$1" "$2" "$3"
}

version_ge() {
  [[ "$(printf '%s\n%s\n' "$1" "$2" | sort -V | head -n 1)" == "$1" ]]
}

marker_value() {
  local abs="$1" key="$2"
  [[ -f "$abs/.verify-goalie-instance" ]] || return 1
  awk -F= -v key="$key" '$1 == key { print substr($0, index($0, "=") + 1); exit }' "$abs/.verify-goalie-instance"
}

collect_descendants() {
  local parent="$1" pid ppid
  while read -r pid ppid; do
    [[ "$pid" =~ ^[0-9]+$ && "$ppid" =~ ^[0-9]+$ ]] || continue
    if [[ "$ppid" == "$parent" ]]; then
      collect_descendants "$pid"
      printf '%s\n' "$pid"
    fi
  done < <(ps -eo pid=,ppid= 2>/dev/null)
}

stop_pid_tree() {
  local pidfile="$1" token="$2" label="$3"
  [[ -f "$pidfile" ]] || return 0
  local pid
  pid="$(tr -d '[:space:]' < "$pidfile")"
  [[ "$pid" =~ ^[0-9]+$ ]] || { printf 'FAIL: invalid %s pid file %s\n' "$label" "$pidfile" >&2; return 1; }
  if ! kill -0 "$pid" 2>/dev/null; then return 0; fi
  local cmdline
  cmdline="$(tr '\0' ' ' 2>/dev/null < "/proc/$pid/cmdline" || true)"
  if [[ "$cmdline" != *"$token"* ]]; then
    printf 'FAIL: %s PID %s does not contain %s; refusing to terminate\n' "$label" "$pid" "$token" >&2
    return 1
  fi
  local kids p i
  kids="$(collect_descendants "$pid")"
  for p in $kids; do kill -TERM "$p" 2>/dev/null || true; done
  kill -TERM "$pid" 2>/dev/null || true
  for i in $(seq 1 50); do
    if ! kill -0 "$pid" 2>/dev/null; then break; fi
    sleep 0.2
  done
  if kill -0 "$pid" 2>/dev/null; then kill -KILL "$pid" 2>/dev/null || true; fi
  for p in $kids; do
    if kill -0 "$p" 2>/dev/null; then kill -KILL "$p" 2>/dev/null || true; fi
  done
  sleep 0.2
  if kill -0 "$pid" 2>/dev/null; then
    printf 'FAIL: could not stop %s PID %s\n' "$label" "$pid" >&2
    return 1
  fi
  return 0
}

stop_db_service() {
  local abs="$1" token="$2" pgname="$3"
  local pidfile="$abs/db.pid"
  if [[ -f "$pidfile" ]]; then
    local pid
    pid="$(tr -d '[:space:]' < "$pidfile")"
    [[ "$pid" =~ ^[0-9]+$ ]] || { printf 'FAIL: invalid db pid file %s\n' "$pidfile" >&2; return 1; }
    if kill -0 "$pid" 2>/dev/null; then
      local cmdline
      cmdline="$(tr '\0' ' ' 2>/dev/null < "/proc/$pid/cmdline" || true)"
      if [[ "$cmdline" != *"$token"* ]]; then
        printf 'FAIL: db PID %s does not contain %s; refusing to terminate\n' "$pid" "$token" >&2
        return 1
      fi
      kill -TERM "$pid" 2>/dev/null || true
      local i
      for i in $(seq 1 100); do
        if ! kill -0 "$pid" 2>/dev/null; then break; fi
        sleep 0.2
      done
      if kill -0 "$pid" 2>/dev/null; then
        local kids p
        kids="$(collect_descendants "$pid")"
        for p in $kids; do kill -KILL "$p" 2>/dev/null || true; done
        kill -KILL "$pid" 2>/dev/null || true
      fi
    fi
  fi
  if [[ -n "$pgname" ]] && command -v pg0 >/dev/null 2>&1; then
    pg0 stop --name "$pgname" >/dev/null 2>&1 || true
  fi
  return 0
}

stop_services_only() {
  local rel="$1" abs="$2" pgname="${3:-}" rc=0 container=""
  if [[ -f "$abs/app.pid" ]]; then
    stop_pid_tree "$abs/app.pid" "$rel" "app" || rc=1
  fi
  if [[ -f "$abs/db.pid" ]]; then
    if [[ -z "$pgname" ]]; then pgname="goalie-$(slug_of "$rel")"; fi
    stop_db_service "$abs" "$rel" "$pgname" || rc=1
  fi
  if [[ -f "$abs/dex.container" ]]; then
    container="$(tr -d '[:space:]' < "$abs/dex.container")"
    if [[ "$container" =~ ^goalie-verify-[A-Za-z0-9._-]+-[0-9]+$ ]]; then
      if command -v podman >/dev/null 2>&1; then
        podman rm -f "$container" >/dev/null 2>&1 || true
        if ! names="$(podman ps -a --format '{{.Names}}' 2>/dev/null)"; then
          printf 'FAIL: podman ps failed while verifying container removal\n' >&2
          rc=1
        elif printf '%s\n' "$names" | grep -Fxq "$container"; then
          printf 'FAIL: Dex container %s still exists\n' "$container" >&2
          rc=1
        fi
      else
        printf 'FAIL: podman unavailable; cannot remove Dex container %s\n' "$container" >&2
        rc=1
      fi
    else
      printf 'FAIL: invalid container name in %s/dex.container\n' "$abs" >&2
      rc=1
    fi
  fi
  if [[ -f "$abs/dex.pid" && -n "$container" ]]; then
    stop_pid_tree "$abs/dex.pid" "$container" "dex client" || rc=1
  fi
  return "$rc"
}

wait_health_ready() {
  local base="$1" timeout="$2" pidfile="$3"
  local hdr="$TMP_DIR/wait-health.h" body="$TMP_DIR/wait-health.b" code deadline=$((SECONDS + timeout)) pid
  while (( SECONDS < deadline )); do
    if [[ -f "$pidfile" ]]; then
      pid="$(tr -d '[:space:]' < "$pidfile" 2>/dev/null || true)"
      if [[ "$pid" =~ ^[0-9]+$ ]] && ! kill -0 "$pid" 2>/dev/null; then return 1; fi
    fi
    if code="$(http_fetch GET "$base/health" 3 "$hdr" "$body" 2>/dev/null)"; then
      if [[ "$code" == 200 ]] && json_field_equals "$body" status ready; then return 0; fi
    fi
    sleep 0.5
  done
  return 1
}

wait_http_200() {
  local url="$1" timeout="$2" pidfile="$3"
  local hdr="$TMP_DIR/wait-http.h" body="$TMP_DIR/wait-http.b" code deadline=$((SECONDS + timeout)) pid
  while (( SECONDS < deadline )); do
    if [[ -f "$pidfile" ]]; then
      pid="$(tr -d '[:space:]' < "$pidfile" 2>/dev/null || true)"
      if [[ "$pid" =~ ^[0-9]+$ ]] && ! kill -0 "$pid" 2>/dev/null; then return 1; fi
    fi
    if code="$(http_fetch GET "$url" 3 "$hdr" "$body" 2>/dev/null)"; then
      [[ "$code" == 200 ]] && return 0
    fi
    sleep 0.5
  done
  return 1
}

wait_for_log() {
  local file="$1" pattern="$2" timeout="$3" pidfile="$4"
  local deadline=$((SECONDS + timeout)) pid
  while (( SECONDS < deadline )); do
    if grep -Fq -- "$pattern" "$file" 2>/dev/null; then return 0; fi
    if [[ -f "$pidfile" ]]; then
      pid="$(tr -d '[:space:]' < "$pidfile" 2>/dev/null || true)"
      if [[ "$pid" =~ ^[0-9]+$ ]] && ! kill -0 "$pid" 2>/dev/null; then return 1; fi
    fi
    sleep 0.5
  done
  return 1
}

cmd_launch() {
  local app_port="" dex_port="" db_port="" variant="demo"
  while (( $# > 0 )); do
    case "$1" in
      --instance-dir) [[ $# -ge 2 ]] || die "--instance-dir requires a value"; resolve_instance_rel "$2"; shift 2 ;;
      --app-port) [[ $# -ge 2 ]] || die "--app-port requires a value"; app_port="$2"; shift 2 ;;
      --dex-port) [[ $# -ge 2 ]] || die "--dex-port requires a value"; dex_port="$2"; shift 2 ;;
      --db-port) [[ $# -ge 2 ]] || die "--db-port requires a value"; db_port="$2"; shift 2 ;;
      --variant) [[ $# -ge 2 ]] || die "--variant requires a value"; variant="$2"; shift 2 ;;
      --help|-h) usage; exit 0 ;;
      *) die "unknown launch option: $1" ;;
    esac
  done
  [[ -n "$INST_REL" ]] || die "launch requires --instance-dir"
  [[ -n "$app_port" && -n "$dex_port" && -n "$db_port" ]] || die "launch requires --app-port, --dex-port, and --db-port"
  [[ "$variant" == "demo" || "$variant" == "blank" ]] || die "--variant must be demo or blank"
  validate_port "--app-port" "$app_port"
  validate_port "--dex-port" "$dex_port"
  validate_port "--db-port" "$db_port"
  if [[ "$app_port" == "$dex_port" || "$app_port" == "$db_port" || "$dex_port" == "$db_port" ]]; then
    die "app, Dex, and database ports must differ"
  fi
  local p
  for p in "$app_port" "$dex_port" "$db_port"; do
    if port_is_reserved "$p"; then die "refusing reserved/live port $p"; fi
  done
  if [[ -e "$INST_ABS" || -L "$INST_ABS" ]]; then die "instance directory already exists: $INST_REL (use a fresh path)"; fi

  local missing=() required cmd
  required=(bun node curl pg0 podman ss ps stat mktemp)
  for cmd in "${required[@]}"; do
    command -v "$cmd" >/dev/null 2>&1 || missing+=("$cmd")
  done
  if (( ${#missing[@]} > 0 )); then
    printf 'FAIL: missing prerequisite command(s): %s\n' "${missing[*]}" >&2
    printf 'Install prerequisites per docs/development.md (Node 24.14+, Bun 1.4.2+, pg0 v0.15.2, Podman). Nothing was started and no instance files were created.\n' >&2
    exit 1
  fi

  local node_version bun_version
  node_version="$(node -v 2>/dev/null | sed -E 's/^v([0-9]+\.[0-9]+\.[0-9]+).*/\1/')"
  bun_version="$(bun --version 2>/dev/null | head -n 1)"
  version_ge "24.14.0" "$node_version" || die "Node 24.14+ required (found ${node_version:-unknown})"
  version_ge "1.4.2" "$bun_version" || die "Bun 1.4.2+ required (found ${bun_version:-unknown})"
  local pg0_version
  pg0_version="$(pg0 --version 2>&1 | tr '\n' ' ' || true)"
  printf '%s\n' "$pg0_version" | grep -Eq '0\.15\.2' || die "pinned pg0 v0.15.2 required (found: ${pg0_version:-no output})"

  for p in "$app_port" "$dex_port" "$db_port"; do
    if listener_on_port "$p"; then die "port $p already has a listener; choose an unused loopback port"; fi
  done

  TMP_DIR="$(mktemp -d)"
  chmod 700 "$TMP_DIR"
  local app_url="http://127.0.0.1:$app_port"
  local dex_issuer="http://127.0.0.1:$dex_port/dex"
  local slug container pg_name setup_log
  slug="$(slug_of "$INST_REL")"
  container="goalie-verify-${slug}-$$"
  pg_name="goalie-${slug}"
  setup_log="$TMP_DIR/setup.log"

  info "prerequisites and ports verified; creating isolated instance $INST_REL"
  if ! env -i PATH="$PATH" HOME="$HOME" bun run local:setup \
      --instance-dir "$INST_REL" --variant "$variant" \
      --app-url "$app_url" --dex-issuer "$dex_issuer" \
      --listen-port "$dex_port" --database-port "$db_port" > "$setup_log" 2>&1; then
    printf 'FAIL: local:setup failed (no services started):\n' >&2
    cat "$setup_log" >&2 || true
    exit 1
  fi
  cp "$setup_log" "$INST_ABS/setup.log"
  chmod 600 "$INST_ABS/setup.log"
  [[ -f "$INST_ABS/.env" && -f "$INST_ABS/credentials.json" && -f "$INST_ABS/dex/config.yaml" ]] || die "local:setup did not create expected private files"
  chmod 600 "$INST_ABS/.env" "$INST_ABS/credentials.json"
  chmod 700 "$INST_ABS"

  LAUNCH_SERVICES_STARTED=1
  LAUNCH_PG_NAME="$pg_name"

  info "starting isolated Dex container $container on $dex_issuer"
  printf '%s\n' "$container" > "$INST_ABS/dex.container"
  chmod 600 "$INST_ABS/dex.container"
  podman run --rm --name "$container" --network=host \
    --userns=keep-id --user="$(id -u):$(id -g)" --cpus=.5 --memory=256m \
    --security-opt=no-new-privileges --cap-drop=ALL \
    -v "$INST_ABS/dex:/data:Z" \
    "$DEX_IMAGE" dex serve /data/config.yaml > "$INST_ABS/dex.log" 2>&1 &
  printf '%s\n' "$!" > "$INST_ABS/dex.pid"
  chmod 600 "$INST_ABS/dex.pid"
  if ! wait_http_200 "$dex_issuer/.well-known/openid-configuration" 60 "$INST_ABS/dex.pid"; then
    printf 'FAIL: Dex did not become ready at %s' "$dex_issuer" >&2
    tail -n 30 "$INST_ABS/dex.log" >&2 2>/dev/null || true
    exit 1
  fi
  pass "Dex discovery -> 200 ($dex_issuer)"

  info "starting pg0 supervisor (name $pg_name, port $db_port)"
  env -i PATH="$PATH" HOME="$HOME" bun run db:start -- --instance-dir "$INST_REL" --name "$pg_name" > "$INST_ABS/db.log" 2>&1 &
  printf '%s\n' "$!" > "$INST_ABS/db.pid"
  chmod 600 "$INST_ABS/db.pid"
  if ! wait_for_log "$INST_ABS/db.log" "pg0 ready on 127.0.0.1:${db_port}" 60 "$INST_ABS/db.pid"; then
    printf 'FAIL: pg0 did not become ready on 127.0.0.1:%s\n' "$db_port" >&2
    tail -n 30 "$INST_ABS/db.log" >&2 2>/dev/null || true
    exit 1
  fi
  pass "pg0 ready on 127.0.0.1:$db_port"

  info "running migrations"
  if ! env -i PATH="$PATH" HOME="$HOME" bun --env-file="$INST_REL/.env" scripts/migrate.ts > "$INST_ABS/migrate.log" 2>&1; then
    printf 'FAIL: scripts/migrate.ts failed:\n' >&2
    tail -n 30 "$INST_ABS/migrate.log" >&2 2>/dev/null || true
    exit 1
  fi
  if [[ "$variant" == "demo" ]]; then
    info "seeding demo work (synthetic identities only)"
    if ! env -i PATH="$PATH" HOME="$HOME" bun --env-file="$INST_REL/.env" scripts/seed-work.ts > "$INST_ABS/seed.log" 2>&1; then
      printf 'FAIL: scripts/seed-work.ts failed:\n' >&2
      tail -n 30 "$INST_ABS/seed.log" >&2 2>/dev/null || true
      exit 1
    fi
  fi

  info "starting isolated app on $app_url"
  env -i PATH="$PATH" HOME="$HOME" bun --env-file="$INST_REL/.env" \
    node_modules/@react-router/dev/bin.cjs dev --host 127.0.0.1 --port "$app_port" > "$INST_ABS/app.log" 2>&1 &
  printf '%s\n' "$!" > "$INST_ABS/app.pid"
  chmod 600 "$INST_ABS/app.pid"
  if ! wait_health_ready "$app_url" 120 "$INST_ABS/app.pid"; then
    printf 'FAIL: app did not report ready at %s/health\n' "$app_url" >&2
    tail -n 40 "$INST_ABS/app.log" >&2 2>/dev/null || true
    exit 1
  fi
  pass "GET /health -> 200 ready ($app_url)"

  cat > "$INST_ABS/.verify-goalie-instance" <<EOF
VERSION=1
REL_DIR=$INST_REL
APP_PORT=$app_port
DEX_PORT=$dex_port
DB_PORT=$db_port
PG_NAME=$pg_name
CONTAINER_NAME=$container
EOF
  chmod 600 "$INST_ABS/.verify-goalie-instance"
  LAUNCH_SERVICES_STARTED=0
  pass "launch ready"
  info "instance: $INST_REL"
  info "app: $app_url"
  info "dex: $dex_issuer"
  info "database: 127.0.0.1:$db_port (pg0 name $pg_name)"
  info "credentials: $INST_REL/credentials.json (mode 600; never printed)"
  info "cleanup: bash .agents/skills/verify-goalie/scripts/verify-goalie.sh cleanup --instance-dir $INST_REL"
}

cmd_doctor() {
  local base="" instance_rel=""
  while (( $# > 0 )); do
    case "$1" in
      --base-url) [[ $# -ge 2 ]] || die "--base-url requires a value"; base="$2"; shift 2 ;;
      --instance-dir) [[ $# -ge 2 ]] || die "--instance-dir requires a value"; instance_rel="$2"; shift 2 ;;
      --help|-h) usage; exit 0 ;;
      *) die "unknown doctor option: $1" ;;
    esac
  done
  [[ -n "$base" ]] || die "doctor requires --base-url"
  validate_base_url "$base"
  if [[ -n "$instance_rel" ]]; then resolve_instance_rel "$instance_rel"; fi
  TMP_DIR="$(mktemp -d)"
  chmod 700 "$TMP_DIR"

  local hdr="$TMP_DIR/headers" body="$TMP_DIR/body" code loc

  code="$(http_fetch GET "$BASE_URL/health" 10 "$hdr" "$body")" || die "GET /health transport failed"
  [[ "$code" == 200 ]] || die "GET /health returned $code (expected 200)"
  json_field_equals "$body" status ready || die "GET /health body is not {\"status\":\"ready\"}"
  for expected in "cache-control:no-store" "x-content-type-options:nosniff" "referrer-policy:same-origin" "x-frame-options:DENY"; do
    local name="${expected%%:*}" want="${expected#*:}" got
    got="$(header_value "$hdr" "$name" | tr '[:upper:]' '[:lower:]')"
    want="$(printf '%s' "$want" | tr '[:upper:]' '[:lower:]')"
    [[ "$got" == "$want" ]] || die "GET /health header $name expected '$want', got '${got:-missing}'"
  done
  pass "GET /health -> 200 ready (security headers present)"

  code="$(http_fetch GET "$BASE_URL/livez" 10 "$hdr" "$body")" || die "GET /livez transport failed"
  [[ "$code" == 200 ]] || die "GET /livez returned $code (expected 200)"
  json_field_equals "$body" status alive || die "GET /livez body is not {\"status\":\"alive\"}"
  pass "GET /livez -> 200 alive"

  code="$(http_fetch GET "$BASE_URL/" 10 "$hdr" "$body")" || die "GET / transport failed"
  [[ "$code" == 302 ]] || die "GET / returned $code (expected 302 redirect)"
  loc="$(header_value "$hdr" "location")"
  [[ "$loc" == "/auth/login?returnTo=%2F" ]] || die "GET / location expected /auth/login?returnTo=%2F, got '${loc:-missing}'"
  pass "GET / -> 302 /auth/login?returnTo=%2F"

  code="$(http_fetch GET "$BASE_URL/api/work" 10 "$hdr" "$body")" || die "GET /api/work transport failed"
  [[ "$code" == 401 ]] || die "GET /api/work returned $code (expected 401)"
  json_field_equals "$body" code unauthenticated || die "GET /api/work body code is not unauthenticated"
  pass "GET /api/work -> 401 unauthenticated"

  code="$(http_fetch GET "$BASE_URL/api/work/adrs" 10 "$hdr" "$body")" || die "GET /api/work/adrs transport failed"
  [[ "$code" == 401 ]] || die "GET /api/work/adrs returned $code (expected 401)"
  json_field_equals "$body" code unauthenticated || die "GET /api/work/adrs body code is not unauthenticated"
  pass "GET /api/work/adrs -> 401 unauthenticated"

  code="$(http_fetch POST "$BASE_URL/livez" 10 "$hdr" "$body")" || die "POST /livez transport failed"
  [[ "$code" == 405 ]] || die "POST /livez returned $code (expected 405)"
  header_value "$hdr" "allow" | tr '[:upper:]' '[:lower:]' | grep -Eq '(^|[,[:space:]])get([,[:space:]]|$)' || die "POST /livez Allow header does not include GET"
  pass "POST /livez -> 405 Allow: GET"

  if [[ -n "$instance_rel" ]]; then
    [[ -d "$INST_ABS" ]] || die "instance directory does not exist: $instance_rel"
    local mode
    mode="$(stat -c '%a' "$INST_ABS")"
    [[ "$mode" == "700" ]] || die "instance directory mode is $mode (expected 700)"
    pass "instance directory mode 700 ($instance_rel)"
    for file in .env credentials.json; do
      [[ -f "$INST_ABS/$file" ]] || die "missing private file $instance_rel/$file"
      mode="$(stat -c '%a' "$INST_ABS/$file")"
      [[ "$mode" == "600" ]] || die "$instance_rel/$file mode is $mode (expected 600)"
      pass "private file $instance_rel/$file mode 600 (contents not read)"
    done
    local pidfile pid cmdline
    for item in "app.pid:app" "db.pid:db"; do
      pidfile="${item%%:*}"; local label="${item##*:}"
      if [[ -f "$INST_ABS/$pidfile" ]]; then
        pid="$(tr -d '[:space:]' < "$INST_ABS/$pidfile")"
        [[ "$pid" =~ ^[0-9]+$ ]] || die "invalid $pidfile in $instance_rel"
        kill -0 "$pid" 2>/dev/null || die "$label PID $pid is not alive (stale $pidfile)"
        cmdline="$(tr '\0' ' ' 2>/dev/null < "/proc/$pid/cmdline" || true)"
        [[ "$cmdline" == *"$instance_rel"* ]] || die "$label PID $pid command line does not reference $instance_rel"
        pass "$label PID $pid alive and owned by $instance_rel"
      fi
    done
    if [[ -f "$INST_ABS/.verify-goalie-instance" ]]; then
      local mark_rel mark_app mark_dex container names
      mark_rel="$(marker_value "$INST_ABS" REL_DIR || true)"
      [[ "$mark_rel" == "$instance_rel" ]] || die "instance marker REL_DIR does not match $instance_rel"
      mark_app="$(marker_value "$INST_ABS" APP_PORT || true)"
      mark_dex="$(marker_value "$INST_ABS" DEX_PORT || true)"
      [[ "http://127.0.0.1:$mark_app" == "$BASE_URL" ]] || die "instance marker APP_PORT ($mark_app) does not match --base-url $BASE_URL"
      if [[ -f "$INST_ABS/dex.container" ]]; then
        container="$(tr -d '[:space:]' < "$INST_ABS/dex.container")"
        command -v podman >/dev/null 2>&1 || die "podman unavailable; cannot verify Dex container $container"
        names="$(podman ps -a --format '{{.Names}}' 2>/dev/null)" || die "podman ps failed while checking Dex container"
        printf '%s\n' "$names" | grep -Fxq "$container" || die "Dex container $container is not present"
        pass "Dex container present ($container)"
      fi
      if [[ -n "$mark_dex" ]]; then
        code="$(http_fetch GET "http://127.0.0.1:$mark_dex/dex/.well-known/openid-configuration" 10 "$hdr" "$body")" || die "Dex discovery transport failed"
        [[ "$code" == 200 ]] || die "Dex discovery returned $code (expected 200)"
        pass "Dex discovery -> 200 (127.0.0.1:$mark_dex)"
      fi
    fi
  fi
  pass "doctor complete"
}

drive_fail() {
  local message="$1"
  printf 'FAIL: %s\n' "$message" >&2
  printf 'FAIL: %s\n' "$message" >> "$OUT_DIR/summary.txt"
  exit 1
}

drive_fetch() {
  local prefix="$1" method="$2" path="$3"
  local hdr="$OUT_DIR/${prefix}.headers.txt" body="$OUT_DIR/${prefix}.body.txt" code
  if ! code="$(http_fetch "$method" "$BASE_URL$path" 10 "$hdr" "$body")"; then
    drive_fail "transport failure: $method $BASE_URL$path"
  fi
  LAST_CODE="$code"
  LAST_HDR="$hdr"
  LAST_BODY="$body"
  printf '%s %s%s -> %s\n' "$method" "$BASE_URL" "$path" "$code" >> "$OUT_DIR/summary.txt"
}

cmd_drive() {
  local feature="" out=""
  while (( $# > 0 )); do
    case "$1" in
      --base-url) [[ $# -ge 2 ]] || die "--base-url requires a value"; BASE_URL="${2%/}"; shift 2 ;;
      --feature) [[ $# -ge 2 ]] || die "--feature requires a value"; feature="$2"; shift 2 ;;
      --out) [[ $# -ge 2 ]] || die "--out requires a value"; out="$2"; shift 2 ;;
      --help|-h) usage; exit 0 ;;
      *) die "unknown drive option: $1" ;;
    esac
  done
  [[ -n "${BASE_URL:-}" ]] || die "drive requires --base-url"
  validate_base_url "$BASE_URL"
  [[ -n "$out" ]] || die "drive requires --out <evidence directory>"
  if [[ "$feature" != "health-auth" ]]; then
    die "unsupported --feature '${feature}'; implemented read-only feature: health-auth (see features/*.md for other journeys)"
  fi
  local out_abs
  out_abs="$(realpath -m -- "$out")"
  case "$out_abs/" in
    "$ROOT/.local/"*) die "--out must be outside .local so instance cleanup cannot remove evidence" ;;
  esac
  if [[ -e "$out_abs" ]]; then
    [[ -d "$out_abs" && ! -L "$out_abs" ]] || die "--out exists and is not a directory: $out"
    if [[ -n "$(ls -A "$out_abs")" ]]; then die "--out directory is not empty: $out (use a fresh evidence directory)"; fi
  else
    mkdir -p -- "$out_abs"
  fi
  OUT_DIR="$out_abs"
  chmod 700 "$OUT_DIR"
  {
    printf 'feature=%s\n' "$feature"
    printf 'base_url=%s\n' "$BASE_URL"
    printf 'started_utc=%s\n' "$(date -u +%FT%TZ)"
    printf 'transport=loopback direct; if direct fails and HTTP_PROXY is configured, retry through proxy with --noproxy empty\n'
  } > "$OUT_DIR/summary.txt"

  drive_fetch "01-health-before" GET "/health"
  [[ "$LAST_CODE" == 200 ]] || drive_fail "GET /health before returned $LAST_CODE (expected 200)"
  json_field_equals "$LAST_BODY" status ready || drive_fail "GET /health before body is not ready"
  cp "$LAST_BODY" "$OUT_DIR/01-health-before.snapshot"
  printf 'PASS: GET /health before -> 200 ready\n' >> "$OUT_DIR/summary.txt"

  drive_fetch "02-livez" GET "/livez"
  [[ "$LAST_CODE" == 200 ]] || drive_fail "GET /livez returned $LAST_CODE (expected 200)"
  json_field_equals "$LAST_BODY" status alive || drive_fail "GET /livez body is not alive"
  printf 'PASS: GET /livez -> 200 alive\n' >> "$OUT_DIR/summary.txt"

  drive_fetch "03-root-redirect" GET "/"
  [[ "$LAST_CODE" == 302 ]] || drive_fail "GET / returned $LAST_CODE (expected 302)"
  local loc
  loc="$(header_value "$LAST_HDR" "location")"
  [[ "$loc" == "/auth/login?returnTo=%2F" ]] || drive_fail "GET / location was '${loc:-missing}' (expected /auth/login?returnTo=%2F)"
  printf 'PASS: GET / -> 302 /auth/login?returnTo=%%2F\n' >> "$OUT_DIR/summary.txt"

  drive_fetch "04-work-unauth" GET "/api/work"
  [[ "$LAST_CODE" == 401 ]] || drive_fail "GET /api/work returned $LAST_CODE (expected 401)"
  json_field_equals "$LAST_BODY" code unauthenticated || drive_fail "GET /api/work code is not unauthenticated"
  printf 'PASS: GET /api/work -> 401 unauthenticated\n' >> "$OUT_DIR/summary.txt"

  drive_fetch "05-adrs-unauth" GET "/api/work/adrs"
  [[ "$LAST_CODE" == 401 ]] || drive_fail "GET /api/work/adrs returned $LAST_CODE (expected 401)"
  json_field_equals "$LAST_BODY" code unauthenticated || drive_fail "GET /api/work/adrs code is not unauthenticated"
  printf 'PASS: GET /api/work/adrs -> 401 unauthenticated\n' >> "$OUT_DIR/summary.txt"

  drive_fetch "06-livez-method" POST "/livez"
  [[ "$LAST_CODE" == 405 ]] || drive_fail "POST /livez returned $LAST_CODE (expected 405)"
  header_value "$LAST_HDR" "allow" | tr '[:upper:]' '[:lower:]' | grep -Eq '(^|[,[:space:]])get([,[:space:]]|$)' || drive_fail "POST /livez Allow header does not include GET"
  printf 'PASS: POST /livez -> 405 Allow GET\n' >> "$OUT_DIR/summary.txt"

  drive_fetch "07-health-after" GET "/health"
  [[ "$LAST_CODE" == 200 ]] || drive_fail "GET /health after returned $LAST_CODE (expected 200)"
  json_field_equals "$LAST_BODY" status ready || drive_fail "GET /health after body is not ready"
  cmp -s "$OUT_DIR/01-health-before.snapshot" "$LAST_BODY" || drive_fail "GET /health body changed between before and after"
  rm -f "$OUT_DIR/01-health-before.snapshot"
  printf 'PASS: GET /health after -> 200 ready (identical to before)\n' >> "$OUT_DIR/summary.txt"
  printf 'finished_utc=%s\n' "$(date -u +%FT%TZ)" >> "$OUT_DIR/summary.txt"
  printf 'result=PASS\n' >> "$OUT_DIR/summary.txt"

  pass "drive feature health-auth complete (evidence: $out)"
  pass "raw responses and summary.txt written outside instance directory"
}

cmd_cleanup() {
  local instance_rel=""
  while (( $# > 0 )); do
    case "$1" in
      --instance-dir) [[ $# -ge 2 ]] || die "--instance-dir requires a value"; instance_rel="$2"; shift 2 ;;
      --help|-h) usage; exit 0 ;;
      *) die "unknown cleanup option: $1" ;;
    esac
  done
  [[ -n "$instance_rel" ]] || die "cleanup requires --instance-dir"
  resolve_instance_rel "$instance_rel"
  if [[ ! -e "$INST_ABS" && ! -L "$INST_ABS" ]]; then
    pass "nothing to clean for $INST_REL (directory absent)"
    return 0
  fi
  [[ -d "$INST_ABS" && ! -L "$INST_ABS" ]] || die "refusing cleanup: $INST_REL is not a directory"
  [[ -f "$INST_ABS/.verify-goalie-instance" ]] || die "refusing cleanup: $INST_REL lacks .verify-goalie-instance marker (not created by verify-goalie launch)"
  grep -Fxq 'VERSION=1' "$INST_ABS/.verify-goalie-instance" || die "refusing cleanup: unsupported or invalid instance marker"
  local mark_rel
  mark_rel="$(marker_value "$INST_ABS" REL_DIR || true)"
  [[ "$mark_rel" == "$INST_REL" ]] || die "refusing cleanup: instance marker REL_DIR does not match $INST_REL"

  local pg_name
  pg_name="$(marker_value "$INST_ABS" PG_NAME || true)"
  [[ -n "$pg_name" ]] || pg_name="goalie-$(slug_of "$INST_REL")"

  stop_services_only "$INST_REL" "$INST_ABS" "$pg_name" || die "failed to stop all owned resources; instance directory retained for inspection"

  local port p i
  if command -v ss >/dev/null 2>&1; then
    for key in APP_PORT DEX_PORT DB_PORT; do
      port="$(marker_value "$INST_ABS" "$key" || true)"
      if [[ -n "$port" ]]; then
        for i in $(seq 1 30); do
          if ! listener_on_port "$port"; then break; fi
          sleep 0.2
        done
        if listener_on_port "$port"; then
          die "port $port is still listening after stopping owned resources; instance directory retained"
        fi
      fi
    done
  fi

  rm -rf -- "$INST_ABS"
  if [[ -e "$INST_ABS" || -L "$INST_ABS" ]]; then die "failed to remove $INST_REL"; fi
  pass "cleanup removed $INST_REL"
}

main() {
  local command="${1:-help}"
  shift || true
  case "$command" in
    launch) cmd_launch "$@" ;;
    doctor) cmd_doctor "$@" ;;
    drive) cmd_drive "$@" ;;
    cleanup) cmd_cleanup "$@" ;;
    help|--help|-h) usage ;;
    *) die "unknown command '$command' (use --help)" ;;
  esac
}

main "$@"
