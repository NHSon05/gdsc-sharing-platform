# Assignment — Implementation plan

Total estimate: **4.5–6 days** (about 0.5 day more if task 1b is approved). Task-level checklist: `05_TASKS.md`.

## Step 1 — Domain and database (≈ 1 day)

- `Domain/Assignments/`: `Assignment`, `AssignmentAssignee`, `AssignmentSubmission`, status enums. State transitions live in the entities.
- `Infrastructure/Persistence/Configurations/Assignments/`: FKs, unique and check constraints, indexes per `02_DATA_MODEL.md`.
- `NotificationType.AssignmentAssigned`, `SubmissionReviewed`.
- Migration `AddAssignments`.
- Unit tests: assignment and submission transitions, late submissions, resubmission, lock after `Approved`.

**Checkpoint:** The migration has been reviewed. Apply it to local PostgreSQL before Step 2.

### 1b. (Optional) Delegated assigners

Only if confirmed. Adds a `DepartmentAssigner` table; a Lead / Vice Lead grants or revokes assigning rights in their department; `CanManageAsync` also checks this table.

## Step 2 — API (≈ 1–1.5 days)

- `Application/Features/Assignments/`: DTOs, FluentValidation validators, `IAssignmentService`.
- `Infrastructure/Services/Assignments/AssignmentService.cs`:
  - `CanManageAsync(userId, departmentId)` and `ManagedDepartmentIdsAsync(userId)`, reading `RoleAssignments` the same way `MemberDirectoryService` does.
  - Reads use projection + `AsNoTracking`.
  - Writes check permission on the assignment's department, the assignee scope, and Sharing post ownership.
  - Notifications through `SocialOperations.NotifyAsync`.
- `Api/Controllers/AssignmentsController.cs` per `03_API_CONTRACT.md`, with rate limits and ETags.
- Integration tests (see Testing).

## Step 3 — Frontend (≈ 1.5–2 days)

Create `features/assignments/` with `api`, `hooks`, `queries/keys`, `types`, `components`.

- Rename route `/assignments-preview` → **`/assignments`**, update `sidebar.config.ts`, delete the mock page.
- **"My assignments" tab** (everyone):
  - Filter *To do / Submitted / Approved*; due-date badges (due soon, late).
  - Detail page `/assignments/[id]`: instructions (`MarkdownViewer`), roadmap node link if any, submission form (`Dropdown` for a published Sharing post or `TextField` for a URL; `Textarea` for the note), review note.
- **"Manage" tab** (shown only when `managed/departments` is not empty):
  - Stats as in the mock (open assignments, pending review, participants), from the API.
  - Create/edit dialog: department first (preselected if only one), optional roadmap/node, due date, `MultiSelect` of assignees limited to the chosen department, "Add whole department" button.
  - Submissions table: person, status, submitted time, late flag, link; Approve / Request changes buttons (`Dialog` with a note).
- Reuse shared components: `Pagination`, `Dropdown`, `MultiSelect`, `TextField`, `Textarea`, `SegmentedControl`, `EmptyState`, `LoadingState`.
- i18n `assignments.*` for both `en` and `vi`.

## Step 4 — Integration and docs (≈ 0.5–1 day)

- Roadmap node drawer lists the assignments linked to that node.
- Clicking an `AssignmentAssigned` / `SubmissionReviewed` notification opens the detail page.
- Update `docs/ARCHITECTURE.MD` (Sprint 2 — Assignments) and the files in this folder if the contract changes.

## Testing

### Unit

- `Assignment` and `AssignmentSubmission` transitions, including invalid ones.
- `IsLate` around `DueAtUtc`.
- Validators: `http`/`https` only, a post or URL required, field lengths.

### Integration

- Plain member calls a management endpoint → `403`; `managed/departments` is empty.
- Lead of department A creates / edits / reviews an assignment of department B → `403`.
- A Vice Lead can do everything a Lead can.
- Someone holding roles in two departments manages both; `managed/departments` returns exactly those two.
- Lead assigns someone outside the department → `400`; Admin can.
- Lead loses the role → permission gone on the next request.
- Non-assignee submits → `403`; reads details → `404`.
- Submitting another user's or an unpublished Sharing post → `400`.
- Two concurrent submissions → one row (unique constraint).
- Reviewing an `Approved` submission → `409`; stale `If-Match` → `412`.
- An assignment without a node can be created and submitted; one with a node appears on the node endpoint.
- Migration snapshot check.

### Frontend

- Due-date badge and status label helpers.
- `tsc`, `lint`, `npm test`, `npm run build`.

## Definition of Done

Per `AGENTS.md` section 18: business rules, validation, server-side authorization, build and tests pass, migration reviewed, OpenAPI reflects the endpoints, errors use ProblemDetails, docs updated.
