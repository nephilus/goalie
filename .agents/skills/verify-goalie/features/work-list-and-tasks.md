# Work list and tasks

## Sub-features

- `all-work` / `my-work`: sidebar Workspace destinations; All work shows every in-scope task grouped by workstream; My work filters to work assigned to the signed-in person (`?scope=mine` in the URL).
- `search-filters`: search by title, description, tags, or people (`Search work by title, description, tags, or people`); Status, Tags, Decisions, Workstreams, and More filter dialogs; `Starred only` toggle; clear filters.
- `sort-hide-completed`: `Sort by` choices Current order, Latest update, Due date, Title A–Z; `Hide completed` checkbox (reset to checked on reload).
- `task-create-edit-delete`: create a Main task in a workstream, edit fields (title, description, workstream, status, task type, assignees, lead, due/target dates, tags, linked goals, blocker), delete with confirmation; admin/editor only, viewer read-only.
- `subtask-hierarchy`: `Add subtask` on an unfinished main task; subtask requires a parent in the same workstream; parent with children cannot become a subtask; status changes are non-cascading.
- `status-menu`: task menus change status (`To do`, `In progress`, `Done`) without cascading; reopening allows adding subtasks.
- `updates-timeline`: Updates panel adds Note or Blocker, resolves a blocker, edits/deletes own or admin posts, shows `Timeline`, and retains post history.
- `stars`: star/unstar an item; `Starred only` filter; stars are not timeline entries.
- `layout-start-page`: sidebar `Layout` Standard/Compact saved per account in this browser; `Start page` All work/Workstreams; drafts preserved across preference changes.
- `notification-inbox`: header inbox button opens unread/read notifications and links to source tasks/ADRs (see ADR feature).

## How to get to it (user POV)

1. Sign in; Goalie lands on All work (`/`) with sidebar Workspace: `Workstreams`, `All work`, `My work`, and Manage: `ADRs`, `Goals`, `Shared tags`, `People`.
2. Search or filter the list; open a task accordion to read description, assignees, due date, tags, blocker, latest update, and timeline.
3. Open task actions (⋯ menu) for status changes, `Edit`, `Add subtask`, `Resolve` (when blocked), `Delete`; `Add subtask` is absent on completed parents.
4. Open `Updates` (`View updates`) to add a Note or Blocker, resolve the blocker, or edit/delete a post. Use `Add update` from a workstream task row.
5. Star a task, toggle `Starred only`, change sort, or toggle `Hide completed`. Sidebar `Layout` and `Start page` change presentation and landing only.

## Driving it with verify-goalie

**Preconditions:** Launch a fresh helper instance with `--variant demo` (synthetic admin Alex Morgan, editor Sam Rivera, viewer Taylor Chen; two goals, three workstreams, eight items, four tags):

```sh
bash .agents/skills/verify-goalie/scripts/verify-goalie.sh launch \
  --instance-dir .local/workstream-acceptance-worklist \
  --app-port 4328 --dex-port 5568 --db-port 54341 --variant demo
bash .agents/skills/verify-goalie/scripts/verify-goalie.sh doctor \
  --base-url http://127.0.0.1:4328 \
  --instance-dir .local/workstream-acceptance-worklist
```

Sign in as synthetic admin through the real Dex form (`/auth/login`, `input[name="login"]`, `input[name="password"]`, `button[type="submit"]`). Read credentials privately from the instance; never print them.

**Presentation and preference harnesses (exact commands, isolated instance):**

```sh
node tests/browser/compact-view-browser.mjs \
  --instance-dir .local/workstream-acceptance-worklist \
  --base-url http://127.0.0.1:4328 \
  --playwright-module .local/workstream-acceptance-worklist/node_modules/playwright/index.mjs

node tests/browser/view-preference-browser.mjs \
  --instance-dir .local/workstream-acceptance-worklist \
  --base-url http://127.0.0.1:4328 \
  --playwright-module .local/workstream-acceptance-worklist/node_modules/playwright/index.mjs
```

Observable: each prints `PASS ...` lines, exits 0, and leaves results/screenshots in a timestamped `browser-*` or `compact-browser-*` directory inside the instance. Copy those results to `verification/artifacts/<date>-<slug>/` before cleanup. Both require an external Playwright module with Chrome; they reject non-synthetic identities and live ports. Install Playwright inside the ignored instance as documented in `docs/development.md`.

**Pure list/display rules (no database):**

```sh
node --import tsx --test tests/work-list-view.test.ts \
  tests/work-display.test.ts tests/work-assessment-display.test.ts
```

Observable: TAP `ok` lines for list grouping, filters, sort, hierarchy, display, and assessment gating. This is helper coverage, not an authenticated browser journey.

**Authenticated task journey (isolated browser automation):**

Use Playwright (external module) or CDP/hypruse against the signed-in page; there is no repository script for task CRUD alone.

- `All work` is the active destination; assert task accordions are visible. Click `My work`; assert only tasks assigned to the signed-in person remain (or an explicit empty state).
- Type a unique title into `getByRole('textbox', { name: 'Search work by title, description, tags, or people' })`; assert only matching tasks remain; click `Clear filters` and assert results restore.
- Toggle `Hide completed`; assert done items hide and the hint appears if Done is filtered; reload and assert it resets to checked.
- Click `Workstreams`, open a seeded stream, click `Add task`; panel shows `New work`. Fill Title (`placeholder="A clear, ordinary task"`), choose Workstream, Status, Task type, then click `Create work`. Observable: panel closes, the new task appears in the stream and in All work, and `GET /api/work` includes it with a bumped workspace revision.
- Reopen the task, choose `Edit`, change the title, click `Save changes`; assert the new title persists after `Refresh shared work` and page reload.
- Open the task menu and choose `Add subtask`; create a subtask; assert it nests under the parent and that the parent menu no longer offers converting a parent with children to a subtask. Change the parent's status and assert the child status does not cascade.
- Open `Updates` / `View updates`; add a Note (`Write a note`), then a Blocker (`Describe blocker`); assert the Blocker appears and `Resolve` is available; resolve it and assert the blocker clears while timeline history remains.
- Star the task and toggle `Starred only`; assert only starred work remains. Unstar and toggle off.
- As synthetic viewer, assert edit/create/delete controls are absent and `GET /api/work` is readable while any mutation is rejected `403`. As editor, mutations are allowed. This role check requires separate browser contexts.
- Capture screenshots/ARIA and the observed revision before/after under `verification/artifacts/<date>-<slug>/`, then run helper `cleanup` and confirm evidence survives.

**Database-backed mutation rules (exact command template):** follow `docs/development.md` to start a disposable PostgreSQL, then run the integration suites against it (never against `.local/dev`):

```sh
DATABASE_URL="postgresql://<test-user>:<test-password>@127.0.0.1:<test-port>/<test-db>" \
WORK_TEST_DATABASE_URL="$DATABASE_URL" \
node --env-file-if-exists=.env --import tsx --test tests/work-integration.test.ts
```

Observable: TAP `ok` lines for create/update/delete, revision conflicts, hierarchy, status, blockers, and authorization. Database suites create unique schemas and remove them.

## Gotchas

- Demo seed refuses non-`@example.test` identities and is a no-op when business records exist; use a fresh instance per write run.
- Status changes are non-cascading; adding subtasks requires an unfinished main task and a matching workstream; a task with subtasks cannot become a subtask.
- Editing a post does not change its creation time; deleting a post changes review calculations to surviving history or item creation.
- Task creation, field edits, and stars are not timeline entries; only notes, blockers, blocker resolutions, and ADR history count as timeline activity.
- Writing harnesses/harness scripts reject live ports; never point browser automation at `127.0.0.1:4310` or `.local/dev`.
- Playwright is intentionally not a repository dependency; use an external module with Chrome inside the ignored instance, never `bun add` production Playwright.
- When Vite logs 504 for `/node_modules/.vite/deps/` after first load, wait for optimization and reload; do not treat it as a test failure.
