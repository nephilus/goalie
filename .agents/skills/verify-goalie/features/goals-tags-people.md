# Goals, shared tags, and People

## Sub-features

- `goals-directory`: Manage → `Goals` lists shared outcomes with description and target date; Goalie Suggestions can propose unsaved workstream drafts/goals, but never saves automatically; create/edit/delete goal via panel (`New goal`, `Edit goal`, submit button `Create goal` or `Save changes`).
- `shared-tags-directory`: Manage → `Shared tags` lists defined vocabulary with description and optional workstream scope; common tags can only be managed by an admin; create/edit/delete shared tag (`New shared tag`, submit button `Create tag` or `Save changes`, `Edit shared tag`).
- `people-directory`: Manage → `People` lists people with name, email, team, role badge; role guidance states admin (manage people), editor (manage work), viewer (read-only); edit existing person (`Edit person`, `Edit person` panel, immutable email, `Access role` select).
- `role-affordances`: admin can manage people and work; editor can manage work but not people; viewer is read-only and cannot run assessments; inaccessible controls are absent/disabled and API enforces the same authorization.
- `workstream-goals`: workstreams link to goals (`Workstream linked goals`), shown in workstream review and goal directory; deleting/deactivating relationships must respect existing schema/revision rules.
- `mcp-secondary`: trusted stdio MCP exposes goals/tags/people/workstreams management with the same typed commands/revisions; secondary evidence via tests and isolated tools/call only.

## How to get to it (user POV)

1. Sign in as synthetic admin; open `Goals`, `Shared tags`, or `People` under Manage in the sidebar.
2. In Goals, inspect seeded goals and target dates; create a goal via the manage/create action, fill Title/Description/Target date, save; edit and delete with confirmation.
3. In Shared tags, inspect seeded tags and their optional workstream scope; create a scoped tag as admin and a common tag; verify non-admin editor cannot manage common tags.
4. In People, inspect seeded synthetic people (Alex Morgan admin, Sam Rivera editor, Taylor Chen viewer); edit an existing person's name/role/team with `Save person`; verify email is disabled/immutable. The page edits existing profiles only.
5. Switch browser contexts to editor and viewer: editor can manage work (tasks/workstreams) but People editing is unavailable; viewer sees read-only work and no create/edit/delete/assessment-run controls. Attempt a direct mutation as viewer and observe `403`.

## Driving it with verify-goalie

**Preconditions:** Fresh helper instance with `--variant demo`:

```sh
bash .agents/skills/verify-goalie/scripts/verify-goalie.sh launch \
  --instance-dir .local/verify-goalie-demo \
  --app-port 4341 --dex-port 5568 --db-port 54341 --variant demo
bash .agents/skills/verify-goalie/scripts/verify-goalie.sh doctor \
  --base-url http://127.0.0.1:4341 \
  --instance-dir .local/verify-goalie-demo
```

Sign in through the real Dex form (`/auth/login`, `input[name="login"]`, `input[name="password"]`, `button[type="submit"]`) in a separate browser context per synthetic role; read credentials privately from the instance and never print them.

**Browser/UI journey (use external Playwright with Chrome, CDP, or hypruse; no dedicated repository harness exists for these Manage pages):**

- As admin, click sidebar `Goals`; assert seeded goals appear. Use the Goalie Suggestions/goal controls or manage action to open `New goal`; fill Title/Description/Target date; save; assert the goal appears in the directory and survives reload. Edit it via the `⋯` actions (`Edit`), save; assert updated title/date. Delete it and confirm; assert removal.
- Click `Shared tags`; assert seeded tags appear. Create a tag with Name, Description, and optional Workstream scope; save; assert tag appears in the directory and in task tag options. As editor, assert common-tag management is unavailable; scoped-tag management follows role rules.
- Click `People`; assert the three synthetic people and roles appear. Open `Edit person` for Sam Rivera, change name/team, save; assert the People row and header chip update (email stays immutable/disabled). Do not edit emails to non-`example.test` values.
- As viewer (separate context): assert create/edit/delete and Goalie Suggestions run controls are absent/disabled; attempt a direct authenticated mutation using the viewer session cookie/CSRF and a real `expectedRevision` (e.g. `POST /api/work` with a synthetic command) and assert `403` with no record change.
- As editor: assert task/workstream management is allowed while People editing (admin-only) is unavailable.
- Capture the People/Goals/Tags directory rows, the before/after revision from `GET /api/work`, and any role-denied response under `verification/artifacts/<date>-<slug>/`; then run helper `cleanup` and confirm evidence survives.

**Repository helper tests for shared vocabulary and roles (no live workspace):** run the relevant database-backed integration suites against a disposable PostgreSQL database using the `docs/development.md` setup (set both `DATABASE_URL` and `WORK_TEST_DATABASE_URL`; suites use unique schemas and clean up), e.g.:

```sh
DATABASE_URL="postgresql://<test-user>:<test-password>@127.0.0.1:<test-port>/<test-db>" \
WORK_TEST_DATABASE_URL="$DATABASE_URL" \
node --env-file-if-exists=.env --import tsx --test tests/work-integration.test.ts
```

Also run the pure model/layout tests:

```sh
node --import tsx --test tests/tags.test.ts \
  tests/work-layout.test.ts tests/work-default-view.test.ts
```

Observable: TAP `ok` lines for tag normalization/validation and layout/default-view parsing. Do not claim a role journey from unit tests alone.

## Gotchas

- `--variant blank` creates only a synthetic admin (`goalie-admin@example.test`) and no business records; Goals/Tags/People journeys requiring the three roles need `--variant demo`.
- People email is immutable after creation; editing it is disabled, and the People page edits existing profiles only. Do not create non-`example.test` identities.
- Demo seed refuses a workspace containing non-example identities; use a fresh instance.
- Role authorization is enforced server-side; hiding controls is not proof. A viewer direct API mutation must return `403` and leave the workspace revision unchanged.
- Goalie Suggestions never save automatically and never assign people; manual work remains usable when AI assistance is off.
- Goalie Suggestions and automatic assessments depend on an isolated model provider; without it, verify manual goals/tags/people and mark AI suggestion paths **NOT VERIFIED** with the exact provider prerequisite.
- Shared tag visibility and common-tag admin restriction are distinct from workstream-scoped tag editing; verify both if changing tag authorization.
- There is no dedicated browser harness for these pages; browser automation must be written/run externally (Playwright module with Chrome or CDP/hypruse) and results copied outside the instance before cleanup.
