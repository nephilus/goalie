# Image policy CVE remediation (partial: dependency bumps)

- Date (UTC): 2026-12-21
- Branch: `fix/image-policy-cves-20261221` from `origin/main` `19f4789`
- Goal: clear the 7 fixable HIGH/CRITICAL findings from main-branch CI run 50552365401 job `trusted-image` step "Require passed image policy" (`Image scan status is policy-failed`).

## Root cause and scope

`scripts/scan-image.mjs` blocks HIGH/CRITICAL findings with a non-empty `FixedVersion`. Trivy reported 7 fixable findings in the image built from `19f4789`:

| Finding | Package | Before | Fixed in | After |
| --- | --- | --- | --- | --- |
| CVE-2026-107891 | musl (and musl-utils) in `dhi.io/bun:1.4.2-alpine3.23` | 1.2.5-r23 | 1.2.5-r24 | NOT CHANGED (blocked, see below) |
| CVE-2026-111768, CVE-2026-111770 | `@modelcontextprotocol/server` (direct) | 2.1.0 | 2.3.0 | 2.3.0 |
| CVE-2026-111181 | `body-parser` (transitive via `express@5.2.1`) | 2.3.0 | 2.4.0 | 2.4.0 |
| CVE-2026-139995, CVE-2026-139996 | `react-router` (direct) | 8.4.0 | 8.5.1 | 8.5.1 |

Supporting version changes kept in lockstep with their peers:
- `@modelcontextprotocol/client` 2.1.0 -> 2.3.0 (matches server/core 2.3.0).
- `@react-router/node`, `@react-router/serve`, `@react-router/dev` 8.4.0 -> 8.5.1, plus transitive `@react-router/express` 8.5.1 (these packages pin exact `react-router` peer versions).
- `body-parser` updated with `bun update body-parser` within `express@5.2.1`'s `^2.2.1` range; no override added.

Changed files: `package.json`, `bun.lock`, and this evidence directory. Release manifest `.release-please-manifest.json` remains `{".":"0.2.0"}`; no tags/releases created.

## Commands and results

All commands from `/home/donomarchym/Work/goalie` on the branch:

- `~/.agents/skills/chief-dispatch/scripts/check-repo-ready.sh /home/donomarchym/Work/goalie` -> exit 0, `READY: /home/donomarchym/Work/goalie (ready mode)` (recorded in `logs/check-repo-ready-initial.txt`; first run was on main before branching, same scaffolding output).
- `bun install --frozen-lockfile` -> exit 0, `Checked 276 installs across 363 packages (no changes)`. Log: `logs/bun-install-frozen.txt`.
- `bun run typecheck` -> exit 0 (`react-router typegen && tsc --noEmit`). Log: `logs/typecheck.txt`.
- `GOALIE_BUILD_DIRECTORY=/tmp/goalie-build-cves bun run build` -> exit 0, client and server built. Separate output dir avoided the running app on port 4310. Log: `logs/build.txt`.
- `node --import tsx --test tests/image-policy.test.ts` -> exit 0, 5 pass / 0 fail. Log: `logs/test-image-policy.txt`.
- `bun run test` -> exit 1 in sandbox: provider/HTTP tests fail with `listen EACCES: permission denied 127.0.0.1`; DB suites skip without `WORK_TEST_DATABASE_URL`. Not caused by the dependency diff; full suite is NOT VERIFIED in this sandbox. Log: `logs/test-no-db.txt`.
- Resolved installed versions verified from `node_modules/*/package.json`: server 2.3.0, client 2.3.0, react-router 8.5.1, @react-router/{node,serve,dev} 8.5.1, body-parser 2.4.0, express 5.2.1. Log: `logs/dependency-versions.txt`.

## verify-goalie harness

- `bash .agents/skills/verify-goalie/scripts/verify-goalie.sh launch --instance-dir .local/verify-goalie-cves --app-port 4341 --dex-port 5568 --db-port 54341 --variant demo` -> exit 1, `FAIL: missing prerequisite command(s): pg0`. Nothing was started or created. Log: `logs/verify-launch.txt`.
- Read-only harness against the owner-authorized running synthetic app on `127.0.0.1:4310` (allowed read-only by the skill):
  - `doctor --base-url http://127.0.0.1:4310` -> exit 0 with PASS for `/health` 200 ready, `/livez` 200 alive, `/` 302 redirect, `/api/work` 401, `/api/work/adrs` 401, `POST /livez` 405. Log: `logs/verify-doctor-live.txt`.
  - `drive --base-url http://127.0.0.1:4310 --feature health-auth --out verification/artifacts/20261221-image-policy-cves/skill-run` -> exit 0, `PASS: drive feature health-auth complete`. Evidence: `skill-run/summary.txt` plus raw headers/bodies. Log: `logs/verify-drive-live.txt`.
- Isolated-instance authenticated browser proof, write journeys, and cleanup of a fresh instance are NOT VERIFIED because `pg0`/Podman launch is unavailable in this sandbox.

## NOT VERIFIED

- DHI base image digest refresh / musl 1.2.5-r24: `docker manifest inspect dhi.io/bun:1.4.2-alpine3.23` and `...-dev` both fail with `unauthorized: Unauthorized`; no `DHI_USERNAME`/`DHI_TOKEN` or `DOCKER_CONFIG` is available to this sandbox. Dockerfile `FROM` digests and OCI base labels were therefore left unchanged rather than guessed. Log: `logs/docker-manifest-inspect.txt`.
- Full image build (`docker build --pull`), Trivy scan (`scripts/scan-image.mjs`), container smoke test, Kubernetes/Helm acceptance, and the `trusted-image` CI gate require DHI credentials and network access; not run locally.
- Full `bun run test` with zero skips (CI runs PostgreSQL plus loopback listening) is blocked by sandbox `EACCES` on `127.0.0.1` and absent disposable PostgreSQL/pg0.

## Blocker and partial state

The dependency bumps clear 6 of 7 fixable findings (MCP server, react-router, body-parser). CVE-2026-107891 (musl) remains fixable until the DHI base image digests in `Dockerfile` are refreshed by someone with DHI registry access. The built image policy in CI will remain `policy-failed` on musl until that follow-up lands; this branch is a verified partial on dependency remediation, not a green trusted-image scan.

## Visual proof

- `visual-proof/image-policy-cves-proof.png` (rendered from `visual-proof/transcript.txt` with `~/.agents/pstack/enforce/capture-proof terminal`)
- `visual-proof/index.md`
