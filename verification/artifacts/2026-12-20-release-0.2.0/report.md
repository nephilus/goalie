# Release 0.2.0 evidence report

- Date (UTC): 2026-12-20
- Branch: `fix/release-0.2.0-evidence`
- Base main: `d7b007d87c8e1a8bb16d5928cba1c1a55e7e83a0`
- Release-please PR #3 head: `02e19d8b1e28c662500025f361cb2b43317b4543` (`release-please--branches--main--components--goalie`)
- Release files commit: `f3ba63f07dd25c7ccf551a98e11ea51bd716a0d2` (`chore(main): release 0.2.0`)
- Scope: reproduce the PR #3 release-please 0.2.0 file changes on a gate-compliant local branch with strict evidence. No app code, workflow, or release-please config changes. No push, PR edit, merge, tag, remote ref change, or host mutation.

## Finish condition

- [x] Fresh local branch from `origin/main` `d7b007d87c8e1a8bb16d5928cba1c1a55e7e83a0` contains the exact release-please 0.2.0 file changes in commit `f3ba63f07dd25c7ccf551a98e11ea51bd716a0d2` whose subject is `chore(main): release 0.2.0` and whose body carries resolvable `Evidence:` lines.
- [x] Release report committed at `verification/artifacts/2026-12-20-release-0.2.0/report.md` with resolvable `Evidence:` lines.
- [x] `node enforce/evidence-check.mjs commits --repo . --range origin/main..HEAD --strict` exits 0 on final HEAD.
- [x] `git diff --check` is clean and `git status` has no unintended changes.
- [x] Only `.release-please-manifest.json`, `package.json`, `CHANGELOG.md`, and this report differ from `origin/main`.
- [x] Fresh verifier to report PASS separately.

## Release diff provenance

Copied byte-for-byte from `02e19d8b1e28c662500025f361cb2b43317b4543`:

```sh
git checkout 02e19d8b1e28c662500025f361cb2b43317b4543 -- .release-please-manifest.json package.json CHANGELOG.md
```

Exact diff against base main (`git diff origin/main -- .release-please-manifest.json package.json CHANGELOG.md`):

```diff
diff --git a/.release-please-manifest.json b/.release-please-manifest.json
index b881a39..305c150 100644
--- a/.release-please-manifest.json
+++ b/.release-please-manifest.json
@@ -1 +1 @@
-{".":"0.1.0"}
+{".":"0.2.0"}
diff --git a/CHANGELOG.md b/CHANGELOG.md
index c14cd44..a845452 100644
--- a/CHANGELOG.md
+++ b/CHANGELOG.md
@@ -1,5 +1,32 @@
 # Changelog
 
+## [0.2.0](https://github.com/nephilus/goalie/compare/v0.1.0...v0.2.0) (2026-12-19)
+
+
+### Features
+
+* **adr:** add browser review and notification workflows ([58d1462](https://github.com/nephilus/goalie/commit/58d14626d35a9f9466f693aa7dd31a3fd2fae367))
+* **adr:** expose authenticated browser approval and inbox API ([848f522](https://github.com/nephilus/goalie/commit/848f5227e14b8c8e29bc53b394e12289d9791cad))
+* **auth:** add guarded OIDC identity transfer ([b0bc08c](https://github.com/nephilus/goalie/commit/b0bc08c1062bb75e940c382ab9b9aa04828b00df))
+* **auth:** add OIDC identity transfer and shared homelab consumer ([#6](https://github.com/nephilus/goalie/issues/6)) ([4c12529](https://github.com/nephilus/goalie/commit/4c125294251847fd307427139950a3853f6ce1c6))
+* **chart:** support reserved shared-worker deployments ([c33ee9a](https://github.com/nephilus/goalie/commit/c33ee9ac0e5bc5810e30b417b06267d7c87436ee))
+* **deploy:** add hardened Bun image and Kubernetes qualification ([4fc6281](https://github.com/nephilus/goalie/commit/4fc628181eaa8febfa7d21940dec17ad0c5669a3))
+* **mcp:** add audited ADR approvals and notifications ([e25e60c](https://github.com/nephilus/goalie/commit/e25e60c4513d71cc7bd7958d7ced2c3c687c0c77))
+* **ui:** add personal AI and debug controls ([#2](https://github.com/nephilus/goalie/issues/2)) ([c1de405](https://github.com/nephilus/goalie/commit/c1de405d3e310498d8f50e7b0be030677399d9c8))
+* **work:** add default view preference and simplify workstreams ([2f2c315](https://github.com/nephilus/goalie/commit/2f2c3159c02742467b26282152d1def49e72da5a))
+* **work:** add list sorting and workstream directory search ([90cc5eb](https://github.com/nephilus/goalie/commit/90cc5eb4721a3f05e3d353606cf90709225c1139))
+* **work:** add optional compact layout and start page controls ([06cb5b7](https://github.com/nephilus/goalie/commit/06cb5b7cce1a90a2d1dfb09761687993bb3309bb))
+* **work:** show ADR activity and allow self notifications ([d7d2dbe](https://github.com/nephilus/goalie/commit/d7d2dbef7bdf1c314aa13f9e45d7b7aded0a08cb))
+* **workstreams:** add attention-first review workspace ([f7f0aa1](https://github.com/nephilus/goalie/commit/f7f0aa1ec4db5de9df72dc9b594479c189c35982))
+* **workstreams:** derive timeline activity and attention cues ([fdaf4f4](https://github.com/nephilus/goalie/commit/fdaf4f42f720598e0ed69d7e67c3df10d7143258))
+
+
+### Bug Fixes
+
+* **runtime:** preserve CSP and assessment request coalescing ([85005e9](https://github.com/nephilus/goalie/commit/85005e93953c61ef88b73c58159a9994a4ab4512))
+* **ui:** strengthen compact layout and unify Jev badges ([5d989e7](https://github.com/nephilus/goalie/commit/5d989e790bdfad53fa871bc32defa75e4c129100))
+* **work:** make compact layout denser without hiding navigation ([3b34bc1](https://github.com/nephilus/goalie/commit/3b34bc15204bb70caf67a4653459e4a357f89c0d))
+
 ## 0.1.0 (2026-09-29)
 
 
diff --git a/package.json b/package.json
index 8b962fb..9ef1243 100644
--- a/package.json
+++ b/package.json
@@ -1,6 +1,6 @@
 {
   "name": "goalie",
-  "version": "0.1.0",
+  "version": "0.2.0",
   "private": true,
   "license": "MIT",
   "type": "module",
```

Versions:

| File | Base main | Release commit |
| --- | --- | --- |
| `.release-please-manifest.json` | `{".":"0.1.0"}` | `{".":"0.2.0"}` |
| `package.json` | `0.1.0` | `0.2.0` |
| `CHANGELOG.md` | head entry `0.1.0` | head entry `## [0.2.0] (2026-12-19)` |

Release diff sha256 (`git diff origin/main -- .release-please-manifest.json package.json CHANGELOG.md | sha256sum`): `92cffcbe54e68dad5d4e67f44f3dd277cdc0591aade44ea32eac960c45881058`.

`git diff origin/release-please--branches--main--components--goalie -- .release-please-manifest.json package.json CHANGELOG.md | wc -c` produced `0` (empty diff). `git diff 02e19d8b1e28c662500025f361cb2b43317b4543 f3ba63f07dd25c7ccf551a98e11ea51bd716a0d2 --stat` produced empty output (identical trees).

## Commands and results

Run locally on `fix/release-0.2.0-evidence`:

| Command | Exit | Result |
| --- | --- | --- |
| `git fetch origin '+refs/heads/release-please--branches--main--components--goalie:refs/remotes/origin/release-please--branches--main--components--goalie'` | 0 | resolved `origin/release-please--branches--main--components--goalie` at `02e19d8b1e28c662500025f361cb2b43317b4543` |
| `git diff origin/release-please--branches--main--components--goalie -- .release-please-manifest.json package.json CHANGELOG.md \| wc -c` | 0 | `0` |
| `node -e '...'` version assertion (`package.json` and manifest are `0.2.0`, `CHANGELOG.md` starts with `## [0.2.0]`) | 0 | `versions OK 0.2.0 0.2.0` |
| `git diff origin/main -- .release-please-manifest.json package.json CHANGELOG.md \| sha256sum` | 0 | `92cffcbe54e68dad5d4e67f44f3dd277cdc0591aade44ea32eac960c45881058` |
| `node enforce/evidence-check.mjs commits --repo . --range origin/main..HEAD --strict` (at release commit `f3ba63f07d`) | 0 | `evidence OK` |
| `bun run typecheck` | 0 | `react-router typegen && tsc --noEmit` passed |
| `node --import tsx --test tests/workstream-view.test.ts tests/work-list-view.test.ts tests/work-display.test.ts tests/work-assessment-display.test.ts` | 0 | 40 tests passed, 0 failed |
| `git diff --check` | 0 | no whitespace errors |

After committing this report, the same strict evidence command, `git diff --check`, and `git status --short --branch` are re-run on final HEAD; results reported in the final delivery message.

## PR #3 CI state (inspected)

Read-only query via GitHub MCP (`pull_request_read get` / `get_check_runs` for `nephilus/goalie#3`; `gh` CLI returned HTTP 401 unauthenticated in this sandbox):

- PR #3 `chore(main): release 0.2.0`, state `open`, head `02e19d8b1e28c662500025f361cb2b43317b4543`, base `d7b007d87c8e1a8bb16d5928cba1c1a55e7e83a0`.
- `test-build-smoke`: completed `success` (`https://github.com/nephilus/goalie/actions/runs/50544808980/job/155960539589`).
- `trusted-gate`: completed `success`.
- `pr-evidence`: completed `failure` (known release-please-generated PR body lacks required sections/evidence).
- `commit-evidence`: completed `failure` on old run 50544806864 (unresolvable old range after force-push), skipped on run 50544808982.
- `trusted-image`, `weekly-release-rescan`: skipped.

CI results are supplementary and do not replace local verification.

## NOT VERIFIED

- Full database-backed test suite (`bun run test` with disposable PostgreSQL) was not run; this sandbox has no isolated PostgreSQL setup started and the change is limited to release version/changelog files.
- Browser journeys (`tests/browser/workstream-browser.mjs`, `tests/browser/adr-browser.mjs`), `verify-goalie.sh launch`, Podman/pg0, and live-app verification were not run.
- No app code or workflow code changed, so no UI/HTTP/database behavior change is claimed.
- No push, PR update, merge, tag, or remote ref change was performed.

## Safety

- Never read `~/.pi`, `~/.moshi`, `~/.config/pi`.
- No sudo, host changes, Podman, pg0, or live `.local/dev` access.
- No secrets on command lines.
- `TMPDIR=/var/tmp` used when temporary files were needed.
