# ADRs, approvals, and inbox

## Sub-features

- `adr-registry`: `ADRs` under Manage opens the registry; search ADR text or document URL (`Search ADR text or document URL`, placeholder `Search decisions or document URLs`), results pagination (`First page`, `Next page`, `Results pages`).
- `adr-authoring`: `Add ADR` opens overlay authoring for a task; title, decision text, document URL (`https://`), requester, approver, and status/approval fields; save creates structured decision with immutable audit history.
- `adr-review-history`: open an ADR to view `History` (`aria-label="ADR history"`), compare against current saved decision, open owning task, and full document URL (`Full document URL`, `Open full document`).
- `approval-workflow`: `Request approval`, `Approve` / `Record approval` (recorded vs verified principal approvals remain visibly distinct), `Request changes`, `Edit ADR`, with requester/approver identities and history.
- `inbox-notifications`: header notification inbox (`Unread`, `Unread only`) lists approval requests and mentions; selecting a notification links to the source task/ADR and marks read; `Close inbox`.
- `mentions`: timeline posts and ADRs support explicit mention selection (`Find a person`, `Find people to mention`); plain `@name` text is not an identity selection.
- `timeline-adr-events`: ADR creation/approval lifecycle events appear in task and workstream timelines alongside posts, read-only (no post Edit/Delete), with original actor, timestamp, decision text, and link to ADR; they affect Updated/Quiet counts but are not AI assessment input.
- `self-approval-guard`: a self-nominated approver requires the separate `Request approval` step; recorded approval remains distinct from verified approval.
- `mcp-secondary`: trusted stdio MCP `adr_*` and timeline-update tools expose the same operations with strict revision handling and private notifications; secondary evidence only, via protocol tests and isolated tools/call.

## How to get to it (user POV)

1. Sign in; open `ADRs` in the Manage sidebar to browse/search the registry, or open a task's `Updates` panel and use its ADR actions.
2. Click `Add ADR`; enter decision content and choose requester/approver; save. Reopen it from the ADR registry or owning task.
3. Use `Request approval`; sign in as the approver (separate browser context on the isolated instance) and use `Approve`; inspect `History` to confirm the recorded/verified approval event and preserved audit history.
4. Open the header inbox, review `Unread`/`Unread only` items, and open an approval or mention; the browser navigates to the source task/ADR with dirty-draft confirmation when needed.
5. Add a timeline post and choose a mention recipient explicitly; verify the recipient receives an inbox notification.

## Driving it with verify-goalie

**Preconditions:** Fresh helper instance with the `.local/adr-ui-acceptance-*` prefix (required by the ADR browser harness), demo seed, and private synthetic credentials:

```sh
bash .agents/skills/verify-goalie/scripts/verify-goalie.sh launch \
  --instance-dir .local/adr-ui-acceptance-demo \
  --app-port 4318 --dex-port 5568 --db-port 54341 --variant demo
bash .agents/skills/verify-goalie/scripts/verify-goalie.sh doctor \
  --base-url http://127.0.0.1:4318 \
  --instance-dir .local/adr-ui-acceptance-demo
```

**Exact browser harness command (isolated instance only):**

```sh
node tests/browser/adr-browser.mjs \
  --instance-dir .local/adr-ui-acceptance-demo \
  --base-url http://127.0.0.1:4318 \
  --playwright-module .local/adr-ui-acceptance-demo/node_modules/playwright/index.mjs
```

Install Playwright separately inside the ignored instance with Chrome available. Observable: the harness logs in as synthetic admin/editor/viewer via real Dex, creates a synthetic ADR, performs verified approval, checks inbox navigation and mobile draft preservation, prints `PASS ...` for each check, exits 0, and leaves screenshots/results in `.local/adr-ui-acceptance-demo/browser-*`. Copy those results to `verification/artifacts/<date>-<slug>/` before cleanup. The harness expects the demo task `Review pilot launch readiness` and the standard synthetic admin/editor/viewer records.

**Timeline/notification acceptance (optional, same isolated instance family):**

```sh
node tests/browser/notification-timeline-browser.mjs \
  --instance-dir .local/workstream-acceptance-demo \
  --base-url http://127.0.0.1:4328 \
  --playwright-module .local/workstream-acceptance-demo/node_modules/playwright/index.mjs
```

Preconditions per `docs/development.md`: fresh synthetic workstream instance migrated through `0014`, no concurrent scope/provider changes; it writes synthetic records and checks selected self-mentions, separate approval request for self-nominated approver, read-only ADR timeline events, and focus restoration into collapsed timelines. Never run against live data.

**ADR/MCP helper and protocol tests (no live workspace):**

```sh
node --import tsx --test tests/adr.test.ts tests/adr-service.test.ts tests/adr-http.test.ts
```

`tests/adr-integration.test.ts`, `tests/adr-upgrade.test.ts`, and MCP protocol coverage require a disposable PostgreSQL database as documented in `docs/development.md`/`docs/mcp.md` (set both `DATABASE_URL` and `WORK_TEST_DATABASE_URL`; suites create unique schemas and clean them). Observable: TAP `ok` lines; protocol tests launch the actual stdio launcher. Helper/MCP tests do not replace the authenticated browser ADR journey.

For manual Playwright/CDP or hypruse driving: use `ADRs`, `Add ADR`, `Edit ADR`, `Request approval`, `Approve`, `Request changes`, `History`, `Inbox`/`Close inbox`, `Unread only`, `Find people to mention`, and the task `Updates` panel. Assert the audit history actor/timestamps survive reload and that recorded vs verified approval labels differ.

## Gotchas

- The ADR browser harness requires `.local/adr-ui-acceptance-*`; notification/workstream harnesses require `.local/workstream-acceptance-*`. Do not use `.local/verify-goalie-*` with these scripts.
- The ADR harness writes synthetic records; use a fresh instance per run. Reusing an instance can invalidate assumptions; it is not idempotent for all assertions.
- Migrations do not run automatically on connection; run migrations through `0014` explicitly for an updated source instance. Helper `launch` runs `scripts/migrate.ts` before serving.
- Approvals are immutable audit events: recorded approvals and principal-verified approvals are distinct; do not relabel a recorded approval as verified.
- `@name` in plain text is not a mention selection; use the explicit person picker.
- Source navigation from notifications/ADRs uses discard confirmation for dirty drafts; do not bypass it to make a test pass.
- Inbox and notification operations are private; never drive them as the wrong synthetic user or print mention/notification payload secrets.
- ADR history events count in Workstreams Updated/Quiet calculations but are excluded from AI assessment input.
- The optional harness needs external Chrome and Playwright; absence of Playwright is a **NOT VERIFIED** blocker for browser proof, not a reason to replace the journey with helper tests.
