# Assignment — Task list

Tick `[x]` when done. Each task is small enough to build and review in one pass. Estimates in parentheses.

**Current position:** Step 1 migration reviewed. The local PostgreSQL update is pending (task 1.6).

---

## Step 1 — Domain and database

- [x] **1.1** Enums `AssignmentStatus`, `AssignmentSubmissionStatus`; add `NotificationType.AssignmentAssigned`, `SubmissionReviewed`.
- [x] **1.2** Entities `Assignment`, `AssignmentAssignee`, `AssignmentSubmission` with business rules in `Domain/Assignments/`.
- [x] **1.3** EF configuration in `Configurations/Assignments/`, plus 3 `DbSet`s.
- [x] **1.4** Migration `20261213181548_AddAssignments` (creates 3 new tables only).
- [x] **1.5** Unit tests `AssignmentTests.cs` (16 tests).
- [ ] **1.6** Apply the reviewed migration to local PostgreSQL.
  - [x] Review the upgrade and rollback SQL and check the EF model snapshot.
  - [ ] Run `dotnet ef database update` on local PostgreSQL.
- [x] **1.7** Commit Step 1.
- [ ] **1b** _(Only if confirmed)_ `DepartmentAssigner` table so a Lead / Vice Lead can delegate assigning rights. (0.5 day)

## Step 2 — API

### Application (`Application/Features/Assignments/`)

- [ ] **2.1** Request/response DTOs per `03_API_CONTRACT.md`. (1h)
- [ ] **2.2** FluentValidation validators: title, lengths, `http`/`https` URL, paging, `decision`. (1h)
- [ ] **2.3** `IAssignmentService` interface. (0.5h)

### Authorization (`Infrastructure/Services/Assignments/`)

- [ ] **2.4** `ManagedDepartmentIdsAsync(userId)` and `CanManageAsync(userId, departmentId)`: Admin, or an active `LEAD` / `SUBLEAD` in an active membership. Read `RoleAssignments` like `MemberDirectoryService`. (2h)
- [ ] **2.5** Integration tests for 2.4: Lead, Vice Lead, roles in two departments, revoked role, plain member. (2h)

### Service: management

- [ ] **2.6** `CreateAsync`: department permission, node exists (if given), assignees belong to the department (except for Admin). (2h)
- [ ] **2.7** `UpdateAsync`: cannot move to an unmanaged department; checks `Version`. (1h)
- [ ] **2.8** `DeleteAsync` (Draft only), `PublishAsync`, `CloseAsync`. (1h)
- [ ] **2.9** `ReplaceAssigneesAsync`: assignee scope check; returns newly added users for notifications. (1.5h)
- [ ] **2.10** `ListManagedAsync` (status, department, paging) and `ListManagedDepartmentsAsync`. Projection + `AsNoTracking`. (2h)
- [ ] **2.11** `ListSubmissionsAsync`: one row per assignee, including those who have not submitted. (1.5h)
- [ ] **2.12** `ReviewAsync`: approve or request changes. (1h)

### Service: member side

- [ ] **2.13** `ListMineAsync` with `state=todo|submitted|approved`. (1.5h)
- [ ] **2.14** `GetAsync`: assignee or manager; anyone else gets `404`. (1h)
- [ ] **2.15** `SubmitAsync`: Sharing post must be `Published` and owned by the submitter; map the unique-constraint violation to `409`. (2h)
- [ ] **2.16** `ListForNodeAsync(nodeId)` for the roadmap drawer. (1h)

### Notifications and API

- [ ] **2.17** Send `AssignmentAssigned` (on publish, or when users are added to a published assignment) and `SubmissionReviewed` via `SocialOperations.NotifyAsync`. (1.5h)
- [ ] **2.18** `Api/Controllers/AssignmentsController.cs`: `/api/v1/assignments`, ETag / `If-Match`, rate limits `sharing-submit` (submit) and `social-edit` (management), ProblemDetails. Register DI. (2h)
- [ ] **2.19** Check OpenAPI lists every endpoint. (0.5h)

### Integration tests

- [ ] **2.20** Plain member calls a management endpoint → `403`; `managed/departments` is empty. (1h)
- [ ] **2.21** Lead of department A acts on a department B assignment → `403`; Vice Lead can do what a Lead can. (1h)
- [ ] **2.22** Assigning someone outside the department → `400` for a Lead, allowed for Admin. (1h)
- [ ] **2.23** Non-assignee submits → `403`; reads details → `404`. (1h)
- [ ] **2.24** Submitting another user's or an unpublished Sharing post → `400`. (1h)
- [ ] **2.25** Two concurrent submissions → one row; reviewing `Approved` → `409`; stale `If-Match` → `412`. (1.5h)
- [ ] **2.26** An assignment without a node can be created and submitted; one with a node appears on the node endpoint. (1h)
- [ ] **2.27** Commit Step 2.

## Step 3 — Frontend (`frontend/src/features/assignments/`)

### Foundation

- [ ] **3.1** `types`, `api` (BFF routes), `queries/keys`, TanStack Query hooks. (2h)
- [ ] **3.2** i18n `assignments.*` for `en` and `vi`. (1h)
- [ ] **3.3** Pure helpers for due-date badges and status labels, with `node --test` tests. (1h)
- [ ] **3.4** Route `/assignments`, update the link in `sidebar.config.ts`, delete the `assignments-preview` mock. (0.5h)

### Member UI

- [ ] **3.5** "My assignments" tab: `SegmentedControl` To do / Submitted / Approved, card list, `Pagination`, `EmptyState`, `LoadingState`. (3h)
- [ ] **3.6** Detail page `/assignments/[id]`: instructions (`MarkdownViewer`), department, due date, roadmap node link. (2h)
- [ ] **3.7** Submission form: `Dropdown` of the user's published Sharing posts or `TextField` URL, `Textarea` note; show the review note. (3h)

### Manager UI

- [ ] **3.8** "Manage" tab, shown only when `managed/departments` is not empty; stat cards from the API. (2h)
- [ ] **3.9** Create/edit dialog: department (preselected if only one), optional roadmap/node, due date, `MultiSelect` assignees, "Add whole department" button. (4h)
- [ ] **3.10** Publish / Close / Delete (Draft only) buttons with confirmation. (1h)
- [ ] **3.11** Submissions table: person, status, time, late flag, link; Approve / Request changes dialog with a note. (3h)

### Verification

- [ ] **3.12** `tsc`, `lint`, `npm test`, `npm run build`; try it in the browser as Admin, Lead and Member. (1h)
- [ ] **3.13** Commit Step 3.

## Step 4 — Integration and docs

- [ ] **4.1** Roadmap node drawer lists assignments linked to the node. (2h)
- [ ] **4.2** Clicking an `AssignmentAssigned` / `SubmissionReviewed` notification opens the detail page; add notification labels to i18n. (1.5h)
- [ ] **4.3** Update `docs/ARCHITECTURE.MD` (Sprint 2 — Assignments) and `03_API_CONTRACT.md` if the contract changed. (1h)
- [ ] **4.4** Rebuild the container, run an end-to-end check, commit and push. (1h)
