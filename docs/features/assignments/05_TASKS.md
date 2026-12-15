# Assignment — Task list

Tick `[x]` when done. Each task is small enough to build and review in one pass. Estimates in parentheses.

**Current position:** Steps 2 and 3 are implemented. The local PostgreSQL update, concurrency test and browser checks remain open (1.6, 2.25, 3.12).

---

## Step 1 — Domain and database

- [x] **1.1** Enums `AssignmentStatus`, `AssignmentSubmissionStatus`; add `NotificationType.AssignmentAssigned`, `SubmissionReviewed`.
- [x] **1.2** Entities `Assignment`, `AssignmentAssignee`, `AssignmentSubmission` with business rules in `Domain/Assignments/`.
- [x] **1.3** EF configuration in `Configurations/Assignments/`, plus 3 `DbSet`s.
- [x] **1.4** Migration `20261213181548_AddAssignments` (creates 3 new tables only).
- [x] **1.5** Unit tests `AssignmentTests.cs` (16 tests).
- [ ] **1.6** Apply both reviewed migrations to local PostgreSQL.
  - [x] Review the upgrade and rollback SQL and check the EF model snapshot.
  - [ ] Run `dotnet ef database update` on local PostgreSQL.
- [x] **1.7** Commit Step 1.
- [x] **1b** Add the `DepartmentAssigner` entity and `AddDepartmentAssigners` migration for department-specific grants.

## Step 2 — API

### Application (`Application/Features/Assignments/`)

- [x] **2.1** Request/response DTOs per `03_API_CONTRACT.md`. (1h)
- [x] **2.2** FluentValidation validators: title, lengths, `http`/`https` URL, paging, `decision`. (1h)
- [x] **2.3** `IAssignmentService` interface. (0.5h)

### Authorization (`Infrastructure/Services/Assignments/`)

- [x] **2.4** Include Admin, active `LEAD` / `SUBLEAD` roles in active memberships, and `DepartmentAssigners` grants in `ManagedDepartmentIdsAsync` and `CanManageAsync`. (2h)
- [x] **2.4a** Add grant and revoke endpoints restricted to an Admin or an active Lead or Vice Lead of the target department.
- [x] **2.5** Test Lead, Vice Lead, two departments, revoked roles and grants, plain members, and attempts by delegates to grant access. (2h)

### Service: management

- [x] **2.6** `CreateAsync`: department permission, node exists (if given), assignees belong to the department (except for Admin). (2h)
- [x] **2.7** `UpdateAsync`: cannot move to an unmanaged department; checks `Version`. (1h)
- [x] **2.8** `DeleteAsync` (Draft only), `PublishAsync`, `CloseAsync`. (1h)
- [x] **2.9** `ReplaceAssigneesAsync`: assignee scope check; returns newly added users for notifications. (1.5h)
- [x] **2.10** `ListManagedAsync` (status, department, paging) and `ListManagedDepartmentsAsync`. Projection + `AsNoTracking`. (2h)
- [x] **2.11** `ListSubmissionsAsync`: one row per assignee, including those who have not submitted. (1.5h)
- [x] **2.12** `ReviewAsync`: approve or request changes. (1h)

### Service: member side

- [x] **2.13** `ListMineAsync` with `state=todo|submitted|approved`. (1.5h)
- [x] **2.14** `GetAsync`: assignee or manager; anyone else gets `404`. (1h)
- [x] **2.15** `SubmitAsync`: Sharing post must be `Published` and owned by the submitter; map the unique-constraint violation to `409`. (2h)
- [x] **2.16** `ListForNodeAsync(nodeId)` for the roadmap drawer. (1h)

### Notifications and API

- [x] **2.17** Send `AssignmentAssigned` (on publish, or when users are added to a published assignment) and `SubmissionReviewed` via `SocialOperations.NotifyAsync`. (1.5h)
- [x] **2.18** `Api/Controllers/AssignmentsController.cs`: `/api/v1/assignments`, ETag / `If-Match`, rate limits `sharing-submit` (submit) and `social-edit` (management), ProblemDetails. Register DI. (2h)
- [x] **2.19** Check OpenAPI lists every endpoint. (0.5h)

### Integration tests

- [x] **2.20** Plain member calls a management endpoint → `403`; `managed/departments` is empty. (1h)
- [x] **2.21** Lead of department A acts on a department B assignment → `403`; Vice Lead can do what a Lead can. (1h)
- [x] **2.22** Assigning someone outside the department → `400` for a Lead, allowed for Admin. (1h)
- [x] **2.23** Non-assignee submits → `403`; reads details → `404`. (1h)
- [x] **2.24** Submitting another user's or an unpublished Sharing post → `400`. (1h)
- [ ] **2.25** Verify concurrency and version handling.
  - [x] Reviewing `Approved` returns `409` and a stale `If-Match` returns `412`.
  - [ ] Run `ConcurrentFirstSubmissions_OnlyOneCommits` on PostgreSQL.
- [x] **2.26** An assignment without a node can be created and submitted; one with a node appears on the node endpoint. (1h)
- [x] **2.27** Commit Step 2.

## Step 3 — Frontend (`frontend/src/features/assignments/`)

### Foundation

- [x] **3.1** `types`, `api` (BFF routes), `queries/keys`, TanStack Query hooks. (2h)
- [x] **3.2** i18n `assignments.*` for `en` and `vi`. (1h)
- [x] **3.3** Pure helpers for due-date badges and status labels, with `node --test` tests. (1h)
- [x] **3.4** Route `/assignments`, update the link in `sidebar.config.ts`, delete the `assignments-preview` mock. (0.5h)

### Member UI

- [x] **3.5** "My assignments" tab: `SegmentedControl` To do / Submitted / Approved, card list, `Pagination`, `EmptyState`, `LoadingState`. (3h)
- [x] **3.6** Detail page `/assignments/[id]`: instructions (`MarkdownViewer`), department, due date, roadmap node link. (2h)
- [x] **3.7** Submission form: `Dropdown` of the user's published Sharing posts or `TextField` URL, `Textarea` note; show the review note. (3h)

### Manager UI

- [x] **3.8** "Manage" tab, shown only when `managed/departments` is not empty; stat cards from the API. (2h)
- [x] **3.9** Create/edit dialog: department (preselected if only one), optional roadmap/node, due date, `MultiSelect` assignees, "Add whole department" button. (4h)
- [x] **3.10** Publish / Close / Delete (Draft only) buttons with confirmation. (1h)
- [x] **3.11** Submissions table: person, status, time, late flag, link; Approve / Request changes dialog with a note. (3h)

### Verification

- [ ] **3.12** Verify the assignment pages.
  - [x] Run `tsc --noEmit`, `npm run lint`, `npm test` and `npm run build`.
  - [ ] Exercise the workflows in a browser as Admin, Lead and Member.
- [x] **3.13** Commit Step 3.

## Step 4 — Integration and docs

- [ ] **4.1** Roadmap node drawer lists assignments linked to the node. (2h)
- [ ] **4.2** Clicking an `AssignmentAssigned` / `SubmissionReviewed` notification opens the detail page; add notification labels to i18n. (1.5h)
- [ ] **4.3** Update `docs/ARCHITECTURE.MD` (Sprint 2 — Assignments) and `03_API_CONTRACT.md` if the contract changed. (1h)
- [ ] **4.4** Rebuild the container, run an end-to-end check, commit and push. (1h)
