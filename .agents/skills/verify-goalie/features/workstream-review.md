# Workstream review

## Sub-features

- `directory`: Workstreams is a Workspace destination beside All work and My work; rows show stream title, lead, task totals, and activity counts; opening a stream starts review, while editing the stream is an explicit `Edit workstream` action.
- `directories-search-filter-sort`: search title/description ignoring case and whitespace; Lead, linked Goal, and Attention filters combine; Sort by Name, Latest timeline, or Quiet count; `Clear search`/`Clear filters` return focus to search.
- `activity-window`: rolling window 7 days default, plus 14 and 30 days; counts derive client-side from the loaded snapshot and current clock; local clock refreshes once per minute without polling shared work.
- `review-counts`: Updated (timeline entry in window, including cutoff; ADR history counts), Quiet (`doing` only, no timeline entry in window; never had entry means creation older than cutoff), Blocked (unfinished with nonempty current blocker), Attention (unfinished Blocked, Quiet, or current in-scope Needs decision; each item counts at most once).
- `attention-all-tasks`: opened stream starts in Attention; `All tasks` preserves parent/child grouping including context parents; both support task search, status filter, and ordering (latest timeline, title, due date, current order); `Hide completed` starts checked.
- `retention`: a visible flagged item that stops being flagged stays in place labelled `No longer flagged` while it still matches filters; `Refresh attention list`, filter/sort/window change, or leaving/reopening resets retention; deleted or moved items are not retained.
- `task-subtask-grouping`: main tasks and subtasks counted separately, even in the same parent group; child activity does not mark parent Updated; blockers/resolutions/notes/ADR events appear in timelines.
- `timeline-disclosure`: older history expands ten entries at a time; `Add update` opens the existing Updates panel; timeline shows latest entry and specific reasons.
- `start-page-layout`: sidebar `Start page` chooses All work or Workstreams for next load (browser-local per account; All work fallback); `Layout` chooses Standard or Compact immediately without navigation/draft loss; Compact keeps Search and Activity window visible and groups other directory controls in Filters.
- `optional-ai-scope`: Needs decision only from current matching in-scope assessment; pending/failed/stale/out-of-scope do not flag; turning AI assistance off removes AI-derived flags; opening a stream supplies browsing candidates but does not enable or re-scope assessments.

## How to get to it (user POV)

1. Sign in; choose `Workstreams` in the Workspace sidebar, or set `Start page` to Workstreams and reload to land there.
2. Search/filter/sort the directory; choose Activity window (`7 days`, `14 days`, `30 days`); open a workstream row.
3. Inside the stream, switch between `Attention` and `All tasks`; search tasks, filter status, change order, toggle `Hide completed`.
4. Expand a task row to see the latest timeline entry and review reasons; expand older history; click `Add update` to open the Updates panel (same handlers as All work).
5. Use `Refresh attention list` to recompute and clear `No longer flagged` retention; use sidebar `Layout` to compare Standard/Compact without losing drafts.

## Driving it with verify-goalie

**Preconditions:** Fresh helper instance with the `.local/workstream-acceptance-*` prefix (the browser harness requires this exact prefix and demo seed):

```sh
bash .agents/skills/verify-goalie/scripts/verify-goalie.sh launch \
  --instance-dir .local/workstream-acceptance-demo \
  --app-port 4328 --dex-port 5568 --db-port 54341 --variant demo
bash .agents/skills/verify-goalie/scripts/verify-goalie.sh doctor \
  --base-url http://127.0.0.1:4328 \
  --instance-dir .local/workstream-acceptance-demo
```

**Exact browser harness command (writes synthetic boundary fixtures; isolated instance only):**

```sh
node tests/browser/workstream-browser.mjs \
  --instance-dir .local/workstream-acceptance-demo \
  --base-url http://127.0.0.1:4328 \
  --playwright-module .local/workstream-acceptance-demo/node_modules/playwright/index.mjs
```

Install Playwright separately inside the ignored instance with Chrome available (never as a production dependency). Observable: the harness inserts synthetic 8/15/31-day quiet boundaries, a blocked child, a completed item, and a unique retention item; prints `PASS ...` lines covering Attention/All tasks, review counts, directory filters/sorts, hierarchy, and retention; writes timestamped results/screenshots to `.local/workstream-acceptance-demo/browser-*`; exits 0. Copy that output directory to `verification/artifacts/<date>-<slug>/` before cleanup.

Related presentation harnesses use the same instance/arguments; run each in sequence on fresh or dedicated instances when it mutates workspace state:

```sh
node tests/browser/view-preference-browser.mjs \
  --instance-dir .local/workstream-acceptance-demo \
  --base-url http://127.0.0.1:4328 \
  --playwright-module .local/workstream-acceptance-demo/node_modules/playwright/index.mjs
node tests/browser/compact-view-browser.mjs \
  --instance-dir .local/workstream-acceptance-demo \
  --base-url http://127.0.0.1:4328 \
  --playwright-module .local/workstream-acceptance-demo/node_modules/playwright/index.mjs
```

**Utility/view-model helper tests (no database or browser):**

```sh
node --import tsx --test tests/workstream-view.test.ts
```

Observable: TAP `ok` lines for count definitions, window boundaries, directory filtering/sorting, decision freshness/scope gates, and retention with synthetic snapshots. These do not prove focus, responsive behavior, or authenticated mutations.

For manual CDP/hypruse or Playwright driving after real Dex login, use these exact accessible names: sidebar buttons `Workstreams`, `All work`, `My work`; directory search `Search workstreams` (`placeholder="Search title or description"`); task search `Search tasks` (`placeholder="Search tasks and subtasks"`); controls `Activity window`, `Workstream filters`, `All tasks`, `Attention`, `Hide completed`, `Refresh attention list`; task `Add update` and `View updates`. Assert observable counts/labels, retained `No longer flagged` after a status/update change, and that `Refresh attention list` clears retention.

## Gotchas

- The browser harness requires the instance directory prefix `.local/workstream-acceptance-*`; helper `launch` allows it. It rejects app port `4320`, database port `54339`, non-loopback origins, and non-`example.test` identities.
- Helper `launch` starts the isolated dev server; docs recommend a separate compiled build for browser acceptance. Do not run `bun run build` into the root `build/` while the owner's app is running; helper instances do not touch that directory.
- Directory search/filters/sort survive section changes during a mounted route but reset on reload; activity window starts at 7 days when returning to Workstreams.
- Opening a stream always starts fresh Attention (not saved); a context parent is shown when only its child matches.
- `No longer flagged` is UI retention, not a persisted status; deleted or moved items are not retained.
- Quiet never applies to `todo` or `done`; children's activity does not mark parents Updated; ADR history events count as timeline activity but not as AI assessment input.
- Browser harness results live inside the instance and are deleted by `cleanup`; copy them to tracked evidence first.
