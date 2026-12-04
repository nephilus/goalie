# Findings detail — Goalie security audit run-1

Source ref: `5d989e790bdfad53fa871bc32defa75e4c129100` (worktree dirty with untracked local tooling only: `.agents/`, `skills-lock.json`). Profile: standard, full-repo scope. Execution: sandboxed source-and-local-only (sealed `run.sh` harness: no external network, loopback-only, read-only `/src`, scratch-writable, low CPU/memory/process/disk/wall-clock limits).

## Medium or above

None. **No confirmed finding reached `medium`, `high`, or `critical` in this run — in fact no record was confirmed at any severity.** Nothing in this run demonstrated an authentication bypass, a cross-principal read or write, an executed-script path affecting other principals, an approval-integrity or key-projection boundary defeat, or an unauthenticated stop of a shared service. This file therefore has no deep-dive sections; `findings.json` is the authoritative record store.

## Confirmed records

None (0 confirmed; 0 needs_validation; 7 rejected — each rejected record's refutation is recorded in its `reason` field in `findings.json`).

## Rejected candidates worth owner awareness

Three rejections describe real mechanics that remain useful as hardening (full reasoning in `findings.json` and `REPORT.md` §6):

- `goalie/adr/approval-binding/owning-item-title-mutation` — renaming an ADR-owning task leaves the approved ADR displayed against the new title; conforming to the documented contract (`docs/adr-spec.md:19,34`, `adr.server.ts:69-75`), optional title-freeze preference.
- `charts/goalie/templates/deployment.yaml:openjev-key-init-verbatim-copy-newline` — a trailing-newline Secret key passes the init container but is refused by `readPrivateApiKey`, silently disabling assist in the operator's own deployment (fail-closed self-impact); trim/validate in the init program + newline acceptance fixture recommended.
- `work-assist/draft-description-egress-unconditional` — the assist request carries the unsaved draft to the provider because every planned question is decided on it (`work-assist.server.ts:236-241,338-347`); only the full-snapshot read cost remains as optional hardening (no duplication: the draft is carried once, `stateForWorkstream:308`, and goal criteria are the goals' own descriptions, `:288-301,:342`).

## Needs-validation leads

None (see `NEEDS-VALIDATION.md`).
