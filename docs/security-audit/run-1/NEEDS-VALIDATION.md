# Needs validation — Goalie security audit run-1

Source ref `5d989e790bdfad53fa871bc32defa75e4c129100`. **No unresolved leads remain: 0 needs_validation records in `findings.json`.**

The run's single former needs-validation lead, `work-assist/draft-description-egress-unconditional` (unsaved draft text egressed to the model provider), was **source-refuted** by an independent verifier (`p5verify11`) rather than resolved by an owner observation: every field the assist request sends is consumed by at least one planned question — the tag/goal questions instruct the provider to "Select suggest only when the draft text supports this tag/goal" (`app/server/work-assist.server.ts:338-347`), workstream/assignee questions are likewise decided on the draft (`:236-241`, `:210-216`), and a request whose question set would not consume the draft sends nothing at all (empty-plan early return). The former blocker (whether the configured OpenJev deployment retains or logs request bodies) therefore no longer gates any boundary hypothesis; it survives only as context for the §6 hardening note on assist read cost. That note's earlier "draft-description duplication" claim was itself corrected on re-check: the draft description is carried exactly once (`stateForWorkstream:303-317`), each goal option's description is the goal's own (`planWorkstreamGoalQuestions:288-301`, criteria `:342`), and `questionPayload:338-357` never interpolates the draft.

Remaining owner-side facts outside the source/local evidence boundary, recorded as **limits, not leads** (no source-grounded hypothesis was blocked on either):

- OpenJev provider trust model (operator-owned vs third-party/shared, retention/logging of request bodies).
- Live OIDC provider behavior beyond the discovery contract the code consumes (the repository's issuer/discovery binding was source-verified and its candidate refuted).
