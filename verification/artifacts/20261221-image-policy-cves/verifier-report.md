# Independent verifier report — image policy CVE dependency remediation

- Date (UTC): 2026-12-21
- Verifier: fresh independent agent (did not author the change)
- Repository: `nephilus/goalie`
- PR: #13
- Verified branch/HEAD: `verify/image-policy-cves` (worktree `/var/tmp/goalie-verify-pr13`) based on `origin/fix/image-policy-cves-20261221` at `f769ff0446bb030224b33cd6337901a44f7c5b4b`
- Builder commits verified:
  - `4114264b1a64ee6ad725ba40617cb7174b873341` `fix(deps): bump fixable image policy vulnerabilities`
  - `f769ff0446bb030224b33cd6337901a44f7c5b4b` `docs(verification): record image policy CVE check logs`
- Base: `origin/main` `19f4789f58fed74c05ca9e6fe8c83b273182ec25`

## Checklist results

1. **PASS — diff scope and dependency bumps.**
   - `git diff origin/main..HEAD --stat` and `--name-status` show only `package.json` (M), `bun.lock` (M), and new evidence files under `verification/artifacts/20261221-image-policy-cves/`. No application code, workflow, Dockerfile, or release-manifest changes.
   - `package.json` bumps: `@modelcontextprotocol/server` 2.1.0 -> 2.3.0, `@modelcontextprotocol/client` 2.1.0 -> 2.3.0, `react-router` 8.4.0 -> 8.5.1, `@react-router/node`, `@react-router/serve`, `@react-router/dev` 8.4.0 -> 8.5.1.
   - `bun.lock` grep/diff confirms `@modelcontextprotocol/server@2.3.0`, `@modelcontextprotocol/client@2.3.0`, `@modelcontextprotocol/core@2.3.0`, `react-router@8.5.1`, `@react-router/{node,serve,dev,express}@8.5.1`, and `body-parser@2.4.0` (with `express@5.2.1` unchanged and no override added).
   - `git diff --exit-code origin/main..HEAD -- Dockerfile .release-please-manifest.json` exited 0; `.release-please-manifest.json` remains `{".":"0.2.0"}`.
   - Existing repo `node_modules` package versions match the lockfile: server 2.3.0, client 2.3.0, react-router 8.5.1, @react-router/{node,serve,dev,express} 8.5.1, body-parser 2.4.0, express 5.2.1.

2. **PASS — musl blocker reported honestly.**
   - `Dockerfile` digests are unchanged (no invented digest).
   - `report.md` explicitly records musl `1.2.5-r23` as `NOT CHANGED (blocked)` and lists image build/scan/container smoke as NOT VERIFIED, stating the branch is a partial remediation rather than a green image policy.
   - Independent `docker manifest inspect dhi.io/bun:1.4.2-alpine3.23` returned `Get "https://dhi.io/v2/bun/manifests/1.4.2-alpine3.23": unauthorized: Unauthorized` (exit 1); no `DHI_USERNAME`/`DHI_TOKEN` or Docker auth config was available. No digests were guessed.

3. **PARTIAL / NOT VERIFIED — install, typecheck, tests.**
   - `node --import tsx --test tests/image-policy.test.ts` -> exit 0, 5 pass / 0 fail (exact TAP lines for blocking, non-blocking, lower severity, fail-closed inventory, malformed findings).
   - `bun run typecheck` -> exit 0 (`react-router typegen && tsc --noEmit`), run in the fresh worktree using the repository's installed `node_modules` (the worktree node_modules link was removed after checks; no tracked files changed).
   - `bun install --frozen-lockfile` could not be independently reproduced in this sandbox: in the fresh worktree it timed out after 180 s with no cache/network access, and sandbox policy denied reading `~/.bun`. The committed log `logs/bun-install-frozen.txt` records exit 0 with `Checked 276 installs across 363 packages (no changes)`. Marked **NOT VERIFIED** independently; lockfile/package consistency was verified by diff/grep.
   - `bun run test` -> exit 1 in this sandbox, matching the builder's note: loopback tests fail with `listen EACCES: permission denied 127.0.0.1` (10 skipped DB suites without `WORK_TEST_DATABASE_URL`). Full suite / PostgreSQL / browser suites are **NOT VERIFIED** here.

4. **PASS — evidence and artifacts.**
   - `node enforce/evidence-check.mjs commits --repo . --range origin/main..HEAD --strict` -> `evidence OK` (exit 0).
   - `report.md` contains before/after version table, exact commands/results, and `## NOT VERIFIED` limits.
   - `visual-proof/image-policy-cves-proof.png` is 78,512 bytes (<= 2 MB), valid PNG signature `89504e470d0a1a0a`, 936x537.
   - `visual-proof/index.md` records the capture tool/command (`~/.agents/pstack/enforce/capture-proof terminal` from `transcript.txt`), branch/base, and links to raw transcript and full evidence. Note: it has no explicit standalone timestamp/limits line; the date and NOT VERIFIED limits live in `../report.md` and `transcript.txt`.

5. **PASS — repo readiness.**
   - `bash /home/donomarchym/.agents/skills/chief-dispatch/scripts/check-repo-ready.sh /var/tmp/goalie-verify-pr13` -> exit 0, `READY: /var/tmp/goalie-verify-pr13 (ready mode)`.
   - `bash /home/donomarchym/.agents/skills/chief-dispatch/scripts/check-repo-ready.sh --ship /var/tmp/goalie-verify-pr13` -> exit 0, `READY: /var/tmp/goalie-verify-pr13 (ship mode)` (branch `verify/image-policy-cves`, 2 commits ahead of origin/main, strict commit evidence resolves, committed artifacts present).

6. **NOT VERIFIED — PR #13 body.**
   - `gh pr view 13 --repo nephilus/goalie --json body,title,headRefOid` -> `HTTP 401: Requires authentication (https://api.github.com/graphql)`, exit 1; sandbox has no GitHub auth.
   - No committed `pr-body` file exists in the branch. The committed `report.md` has a `## Visual proof` section linking the PNG/index, but no `visual:` line. Whether the live PR body has all template sections, a `Visual proof` section with a `visual:` line, and a pending `## Independent verifier` section is **NOT VERIFIED**.

## NOT VERIFIED and partial status

- **DHI base image / musl CVE-2026-107891 remains unresolved.** Consuming the fixed musl `1.2.5-r24` requires a newer DHI base image digest, which needs DHI registry credentials unavailable in the sandbox. Dockerfile digests were correctly left unchanged rather than fabricated.
- **Image build (`docker build --pull`), Trivy scan (`scripts/scan-image.mjs`), container smoke test, Kubernetes/Helm acceptance, and the `trusted-image` CI gate were not run locally.** CI `trusted-image` will remain `policy-failed` on the musl finding until the DHI follow-up lands.
- Full `bun run test` with PostgreSQL and loopback listeners, isolated `verify-goalie.sh launch` (missing `pg0`), authenticated browser journeys, write journeys, and fresh-instance cleanup are **NOT VERIFIED** in this sandbox. The builder's committed read-only `doctor`/`drive health-auth` run against `127.0.0.1:4310` is recorded in `skill-run/` and `logs/verify-*.txt`; it proves only the unauthenticated read-only HTTP surface.
- **Accepted partial with follow-up:** this branch is verified as a partial dependency remediation (6 of 7 fixable findings: `@modelcontextprotocol/server`, `react-router`, `body-parser`; plus synced peer packages). It must not be represented as clearing the image policy. Required follow-up: refresh the DHI base image digests in `Dockerfile` with DHI credentials, rebuild, rerun Trivy/`scripts/scan-image.mjs`, container smoke, and the `trusted-image` CI gate.

VERDICT: PASS
