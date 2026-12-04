# Security audit — run-1 (2026-12-04)

Source-first audit of commit `5d989e7` (branch `feat/shared-homelab-consumer`), full repository scope, standard profile. Method: source-first static analysis (trust-boundary model, 22 targeted hunting passes, source trace per claim) with bounded sandboxed local execution (loopback-only client/server fixtures against a disposable PostgreSQL, parser/key-file harnesses, rendered chart inspection). No live deployment, cloud, provider, or OIDC probing; no advisory-database matching against the lockfile.

**Result: clean pass — 0 confirmed vulnerabilities, 0 needs-validation leads, 7 rejected candidates** across 32/32 coverage units. Every candidate's mechanics were reproduced or source-traced; each security claim failed independent verification against the documented contract. Both report validators pass.

## Rejected candidates and refutations

1. **Owning-task rename does not invalidate an approved ADR** (`adr.server.ts` `approvalContentChanged` ignores `simple_items.title`). Refuted: `docs/adr-spec.md:19` immutability is the ADR→item `item_id`/`creator_id` SQL binding (`adr.server.ts:69-75`), not an immutable task title; invalidation is documented (`docs/adr-spec.md:34`) and test-pinned (`tests/adr-integration.test.ts:191`) only for ADR content/identity changes. A rename is conforming behavior.
2. **Assist request egresses the unsaved draft to OpenJev unconditionally** (`stateFor`/`stateForWorkstream`). Refuted: every planned question is decided on the draft ("Select suggest only when the draft text supports this tag/goal", `work-assist.server.ts:338-347`); an empty question set sends nothing. `DESIGN.md:44-46` scopes "drafts are not provider input" to saved-work assessments. A follow-up re-check also refuted a residual duplication claim: the draft description is carried exactly once (`:308`), and goal criteria are the goals' own descriptions (`:288-301`, `:342`).
3. **OIDC discovered issuer not compared to the configured issuer.** Refuted: the discovery flow pins the provider to the configured issuer before token use; the library-validated issuer binding holds in source.
4. **ADR history comments visible to all authenticated users** (`readWork`). Refuted: all-authenticated read is the documented product model (`PRODUCT.md`); no lower-trust principal crosses a control.
5. **Assessment snapshot read path** (`work-assessment.server.ts`). Refuted: same snapshot every authenticated read uses; no cross-principal gain.
6. **Helm `openjev-source` projected 0440** (`charts/goalie/templates/deployment.yaml`). Refuted: only same-pod readers can reach it; the init-container mitigation is documented — defense-in-depth, no reachable boundary violation.
7. **Init container copies `openjev-key` verbatim (trailing-newline key silently disables assist).** Refuted as a vulnerability: the operator/CI is the only producer of that Secret — fail-closed self-impact, no lower-trust principal. Retained as a hardening recommendation below.

## Hardening recommendations (not vulnerabilities)

- Trim and printable-ASCII-validate the OpenJev key in the chart init program; add a newline-terminated acceptance fixture (avoids a silent `503 assist_unavailable` from `kubectl --from-file`/`echo`).
- Read narrower than the full workspace snapshot for assist catalogue subsets (`readWork` at `work-assist.server.ts:564,582`); `selectSnapshot` streams the whole workspace on every `GET /api/work`, SSR load, and MCP read/mutate with no LIMIT/cursor (`work.server.ts:41-75`).
- CSRF token lifetime: a fresh OIDC login mints a new session and token (`auth.server.ts:187-188,204,208`), but within a session the token is stable for up to 8 h and is not rotated on an in-session role change (the role is re-read live from `people` on every request, `:84`; no `UPDATE sessions` exists). Optional hardening: rotate on role change to bound a leaked token. Add a `Sec-Fetch-Site` fallback to the Origin-only check.
- `store.server.ts applyImport`: reject dependency cycles, ignore admin-supplied audit actor/time, surface dropped tags instead of silently dropping them.
- `readPrivateApiKey` and `pg0.ts:33`: stat-by-path without descriptor-relative `O_NOFOLLOW`/regular-file/link-count checks; `oidc-migration.server.ts` already models the strong pattern.
- CI: checksums in `scripts/install-qualification-tools.mjs` come from the same host as the binaries; weekly rescan resolves mutable tags.
- Optional product preference: freeze ADR-owning item titles (or copy the title into the ADR at approval) so the displayed context is stable across renames.

## Limits

Owner-side facts outside the source/local evidence boundary: the OpenJev provider's retention/tenancy posture, and live OIDC provider behavior beyond the discovery contract the code consumes. Neither gated a surviving hypothesis. This is a clean run of one commit; it makes no claim about future revisions, and no advisory-database (SCA) matching was performed against `bun.lock`.

## Provenance

Run `goalie-run-1`: 4 reconnaissance passes, 22 hunters, 5 coverage critics (final two returned stop), 7 candidate validators, 11 record verifiers (including post-report re-adjudications that refuted the last confirmed/needs-validation records). Full machine-readable records are committed under [`docs/security-audit/run-1/`](security-audit/run-1/): `findings.json` (7 records, all `rejected` with per-record refutations), `coverage-ledger.json` (32/32 covered), `hardening-global.json` (73 notes), plus `REPORT.md`, `FINDINGS-DETAIL.md`, `NEEDS-VALIDATION.md`, `architecture.md`, `run-metadata.json`, and the sandbox harness `run.sh`. All target-code execution ran in a sealed sandbox: no external network, loopback-only fixtures, read-only source copy, scratch-writable working directory with explicit resource limits, synthetic principals and secrets only.
