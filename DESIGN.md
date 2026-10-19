# Goalie design

## Product shape

Goalie is a focused work surface: scan cross-team work, open a record, make a small update, and return to the list. The current frontend does not serve portfolio dashboards, dependency graphs, boards, planning timelines, or coordination workflows. The active route is `app/routes/work.tsx`; the route adapters are in `app/routes.ts` and the shared service is in `app/server/work.server.ts`.

The UI uses existing shadcn/Radix primitives in `app/components/ui` and Lucide icons. `app/work.css` owns shared layout and theme tokens; `app/workstream.css` adds the workstream directory and review layout. There is no second UI kit or duplicate Sheet library.

## Information architecture

The work surface provides All work, My work, and Workstreams as Workspace destinations, plus Goals, Shared tags, People, and ADRs under Manage. Work items belong to one workstream and may have one level of subtasks. Goals link to workstreams many-to-many; an item's workstream goals are context, not individual contribution claims. Tags are reusable categories: a scoped tag belongs to one workstream, while **Common** means available to every workstream.

Rows expose typed Updates and Edit actions, contextual Add subtask/New task/New workstream actions where permitted, and private Star/Unstar state. Contextual creation opens a complete unsaved draft with the parent, workstream, or goal preselected. Only explicit Save/Create persists it. A completed root must be reopened before adding a subtask, and children cannot have grandchildren.

People is edit-only in the UI and admin-only. Existing names and app roles (`admin`, `editor`, `viewer`) can be edited after exact-target confirmation; email is immutable. There is no Add or Delete person control in the page. Trusted operator API/MCP provisioning and deletion remain separate, with self, last-admin, and reference protections. Dex authenticates; Goalie authorizes every request from the current database role.

## Responsive behavior and visual language

- At 1280px and wider, navigation, work list, and editor/Updates panel share the page. Updates reserves panel width and is non-modal.
- Below 1280px, editors use a focus-contained modal sheet. Below 900px, navigation becomes a modal drawer. Rows reflow according to their available container width, not only the viewport.
- Work and management rows retain readable titles and metadata at narrow widths. Editor actions remain reachable on short screens, with safe-area padding inside the sticky footer.
- Light, dark, and system themes use neutral surfaces, a restrained blue accent, semantic status/error colors, and system sans typography. Body and controls are 16px, secondary text 14px, record titles 18px, panel titles 24px, and page headings 32px at the default browser size.
- Interactive targets are at least 44px. There is one visible page heading; People has no creation action. Explicit open/closed root and child choices persist in browser storage when available.
- Unsaved form changes, editor switching, Refresh, and sign-out use discard protection. Confirmation dialogs own focus above editors and remain usable across responsive transitions.

## Work, filters, and updates

Work status is required (`todo`, `doing`, or `done` in the current work model). Assignment is optional; an empty `assigneeIds` array means Unassigned. The current item blocker is projected from typed `note`, `blocker`, and `blocker_resolved` updates while preserving older baseline blockers. Every new update records its authenticated author and a sorted assignee snapshot. Older null snapshots display Not recorded.

Search and each filter category use any-of semantics; different categories intersect. Status, Tags, Decisions, Workstreams, linked Workstream goals, assignees, due timing, and Starred only compose with All/My work. Clear filters preserves search and navigation mode. Unknown IDs remain restrictive and removable. Stars are account-scoped PostgreSQL preferences: they do not advance the shared revision or reveal another account's stars.

Work-list ordering is a display preference, separate from filters and saved assessment scope. **Current order** preserves workstream-major snapshot order; **Latest update** ranks parent groups across workstreams by their own or visible matching subtasks' newest surviving timeline post; **Due date** uses each item's own date, earliest first and undated last; **Title A–Z** uses casefolded titles with stable ID ties. Children remain nested. Rows show absolute latest-update times and name the subtask when it supplies the parent cue. Field edits and stars do not advance recency; editing a post retains its time, and deletion falls back to surviving history. Expanded details show only the item's own latest update.

The Workstreams directory searches title and description and supports sorting and lead, linked-goal, and attention filters. Opening a stream starts in **Attention**, with **All tasks** as an alternative. Review counts distinguish tasks from subtasks and derive Updated/Quiet from a 7-, 14-, or 30-day window of task timeline activity. Quiet excludes To do and Done work. Blocked reflects the current blocker on unfinished work, not the number of blocker posts. See [workstream review](docs/workstream-view.md) for exact count, navigation, and AI semantics. Workstreams appears first in the sidebar. The footer's Start page selector saves All work or Workstreams per account in this browser for the next load, with All work as the fallback. The separate Layout selector saves Standard or Compact and applies immediately. Standard remains the default. Neither preference change navigates or discards a draft. Compact groups directory controls under Filters and shows each stream as a short title, lead, task totals, and activity summary. Descriptions and linked goals remain in the opened stream. All work and My work use tighter task rows rather than spacious cards. Compact uses narrower page gutters and the available content width, aligns row actions horizontally when space permits, and reduces management-row spacing. In workstream reviews, status, assignees, attention reasons, blockers, and actions stay visible while each task's timeline opens on demand. Zero activity counts are muted, and a breadcrumb replaces repeated stream headings. Updated, Quiet, and Blocked counts use theme-aware green, orange, and red accents with icons and text labels.

Shared mutations run through the typed schemas in `app/shared/work.ts`, authorization and transaction logic in `app/server/work.server.ts`, and the web/MCP adapters. Every shared write supplies an expected workspace revision; stale writes fail closed rather than silently rebasing a draft. Deletions are exact-target and revision-checked, block dependent records instead of cascading, and retain audit history.

## Assessments and optional suggestions

The sidebar footer groups **AI assistance** and **Debug mode** switches; mobile navigation exposes the same controls at the bottom of its drawer. Compact layout puts these switches under Settings while keeping every Manage destination, Layout, and Start page visible. AI assistance is a personal, default-off preference stored per account in this browser and synchronized across its tabs. It does not change another user's settings or the server's provider configuration, and is not an API/MCP authorization boundary.

Effective UI availability requires both that preference and valid server-side Jev configuration. When either is off, draft suggestions, assessments, AI badges, diagnostics, and decision filters are hidden; scheduled requests stop, in-flight client requests are aborted, and late responses are ignored. Existing decision-filter selections do not hide manual work while AI is off. Saved assessments and scope preferences are not deleted. Configured availability is not a live model-health probe: an unreachable or failing provider produces an assistance error without blocking manual fields or Save/Create. Debug is independent and does not enable AI.

Saved-work Goalie decisions are a separate, experimental opt-in from draft assistance. A saved scope combines the account's chosen work filters and is checked server-side before work is assessed and before a result is attached. Current result labels are **Needs decision**, **Ok** (No outstanding decision evidenced), and **Unclear**. They are not health, urgency, or guaranteed absence claims. All work, My work, and workstream reviews share the same Jev mark, badge labels, and input-freshness checks. Healthy workstream reviews have no standing scope disclaimer; pending, failed, paused, and refresh-required checks retain their notices. Debug inspection is off by default; diagnostics show the bounded input, rubric, model metadata, and timing only when explicitly opened.

Assessment input is deliberately bounded: UTC assessment day, saved title, description, status, blocker, and the latest 20 complete updates plus omission metadata. Dates, goals, workstreams, tags, stars, people records, IDs, unrelated work, and drafts are not provider input. Completed work is excluded; title-only records may receive a rules-only unclear result. Provider errors remain visible and require explicit recovery.

Draft Goalie Suggestions can fill only reviewable unsaved workstream, linked-goal, and eligible tag fields. A short title/description pause or blur may request assistance; workstream-goal suggestions use the existing workstream editor flow. Manual choices and removals win, stale responses are ignored, and Save/Create is the only business write. People are never assigned automatically in the UI. The provider is disabled by default and, when enabled, must pass the configured trust boundary described in [deployment](docs/deployment.md).

## Routes and adapters

`app/routes.ts` maps `/` to the work UI, `/api/*` to the work API, `/auth/*` to OIDC login/callback/logout, and `/health` to readiness. The current API resources include `/api/work`, its assistance and assessment paths, `/api/work/adrs` (including record and history reads), `/api/work/notifications`, and `/api/work/notifications/read`. The [browser API reference](docs/adr-browser.md) defines ADR query and command contracts. Web writes require OIDC session authentication, same-origin/CSRF checks, and service authorization. The stdio MCP launcher (`scripts/mcp.ts`) requires `GOALIE_MCP_PERSON_ID`, reads that person from PostgreSQL before serving, and rechecks the current role during calls. It has no network listener and is not a substitute for delegated network authentication.

The active MCP tools cover identity and bounded reads; create/update/delete for goals, workstreams, work, tags, and operator-managed People; typed update operations; private stars; and read-only draft suggestions. Clients should read first and pass the returned revision to mutations. Tool annotations do not authorize destructive actions; clients must apply their own exact-target approval policy.

## Deliberate boundaries

Legacy tables and historical evaluation adapters remain in the repository and migrations for compatibility. They are not silently deleted or converted into the current `simple_*` model. There is no automatic old-data migration, automatic seeding, provider polling, background worker, hosted MCP endpoint, or automatic deployment. PostgreSQL transactions, role checks, revision checks, and bounded responses are the source of truth; UI affordances never replace server authorization.

## ADRs and notifications

The [ADR and work-control specification](docs/adr-spec.md) defines task-owned decisions, approval identity rules, a private inbox, mentions, and the browser controls. The typed ADR service is shared by [MCP operations](docs/mcp.md) and the [browser API](docs/adr-browser.md). The browser provides compact ADR entries in Updates, a Manage registry, a header inbox, and mention pickers. Create, edit, review, and history use overlays rather than a permanently expanded decision form. The existing `Decisions` filter refers to AI assessments, not ADR approval state.

ADR writes share the workspace revision lock with ordinary work. Audit snapshots retain prior content and approval attribution. Plain-name approvals are explicitly recorded; known people approve only under their nominated current editor/admin principal. Notification read state is account-private and does not change that shared revision. Timeline mentions use existing update commands and preserve author/editor authorization. Neither ADR text nor mention IDs are added to AI assessment inputs.

Status-menu actions preserve hierarchy validation without cascading changes. Hide completed is a discreet checkbox that resets to checked on reload, not an active-filter chip. A hint explains when a selected Done status is also hidden by the checkbox. Completed parents remain available as context for matching unfinished children. See the specification for accessibility and browser acceptance requirements.
