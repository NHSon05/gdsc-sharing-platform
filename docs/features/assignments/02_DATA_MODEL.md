# Assignment — Data model

Migration: `20261213181548_AddAssignments`, schema `gdsc`. All timestamps are `timestamptz`; column names use the `AtUtc` suffix, following `BaseEntity`.

Code: `Domain/Assignments/` (`Assignment` is the aggregate root and owns `Assignees` and `Submissions`); EF configuration in `Infrastructure/Persistence/Configurations/Assignments/`.

## 1. Diagram

```mermaid
erDiagram
    DEPARTMENT ||--o{ ASSIGNMENT : owns
    ROADMAP_NODE |o--o{ ASSIGNMENT : "optional"
    ASSIGNMENT ||--o{ ASSIGNMENT_ASSIGNEE : has
    ASSIGNMENT ||--o{ ASSIGNMENT_SUBMISSION : receives
    USER ||--o{ ASSIGNMENT_ASSIGNEE : "is assigned"
    USER ||--o{ ASSIGNMENT_SUBMISSION : submits
    SHARING_CONTENT |o--o{ ASSIGNMENT_SUBMISSION : "optional"
```

## 2. `Assignment`

| Column | Type | Required | Notes |
|---|---|:-:|---|
| `Id` | `Guid` | ✓ | PK |
| `DepartmentId` | `Guid` | ✓ | FK → `Departments`, `Restrict` |
| `RoadmapNodeId` | `Guid?` | | FK → `RoadmapNodes`, `SetNull` |
| `Title` | `varchar(200)` | ✓ | |
| `Instructions` | `text` | | Markdown, sanitized when rendered |
| `DueAtUtc` | `timestamptz` | ✓ | |
| `Status` | `int` | ✓ | `Draft = 0`, `Published = 1`, `Closed = 2` |
| `CreatedByUserId` | `Guid` | ✓ | FK → `Users`, `Restrict` |
| `PublishedAtUtc`, `ClosedAtUtc` | `timestamptz?` | | |
| `Version` | `bigint` | ✓ | Concurrency token, incremented on every change; used as the ETag |
| `CreatedAtUtc`, `UpdatedAtUtc` | | | Audit |

No soft delete: only `Draft` assignments can be deleted, and a draft never has submissions, so it is removed outright (assignees go with it via `Cascade`).

Indexes: (`DepartmentId`, `Status`); (`RoadmapNodeId`) WHERE NOT NULL. Check constraint `Status IN (0,1,2)`.

### State transitions

```text
Draft ──publish (needs ≥ 1 assignee)──▶ Published ──close──▶ Closed
  └──delete (hard)
```

## 3. `AssignmentAssignee`

| Column | Type | Required | Notes |
|---|---|:-:|---|
| `AssignmentId` | `Guid` | ✓ | FK, `Cascade` |
| `UserId` | `Guid` | ✓ | FK → `Users`, `Restrict` |
| `AssignedAtUtc` | `timestamptz` | ✓ | |
| `AssignedByUserId` | `Guid` | ✓ | FK → `Users`, `Restrict` |

PK (`AssignmentId`, `UserId`). Index (`UserId`) for the "My assignments" page.

## 4. `AssignmentSubmission`

| Column | Type | Required | Notes |
|---|---|:-:|---|
| `Id` | `Guid` | ✓ | PK |
| `AssignmentId` | `Guid` | ✓ | FK, `Restrict` |
| `UserId` | `Guid` | ✓ | FK → `Users`, `Restrict` |
| `SharingContentId` | `Guid?` | | FK → `SharingContents`, `Restrict` (Sharing posts are archived, never deleted) |
| `Url` | `varchar(2048)?` | | `http`/`https` only |
| `Note` | `varchar(2000)?` | | |
| `SubmittedAtUtc` | `timestamptz` | ✓ | Latest submission time |
| `IsLate` | `bool` | ✓ | |
| `Status` | `int` | ✓ | `Submitted = 0`, `ChangesRequested = 1`, `Approved = 2` |
| `ReviewNote` | `varchar(2000)?` | | |
| `ReviewedByUserId` | `Guid?` | | FK → `Users`, `Restrict` |
| `ReviewedAtUtc` | `timestamptz?` | | |
| `Version` | `bigint` | ✓ | Concurrency token |

- Unique (`AssignmentId`, `UserId`): blocks duplicate concurrent submissions.
- Check constraint: `SharingContentId IS NOT NULL OR Url IS NOT NULL`.
- Index (`AssignmentId`, `Status`) for the review table.
- Composite FK (`AssignmentId`, `UserId`) → `AssignmentAssignees`, `Restrict`: only assignees can have a submission, and an assignee who submitted cannot be removed, even if the domain layer is bypassed.

### State transitions

```text
Submitted ──request changes (note required)──▶ ChangesRequested ──resubmit──▶ Submitted
    └────────approve──────────▶ Approved (locked)
```

Only a `Submitted` entry can be reviewed. A `ChangesRequested` entry waits for the member to fix and resubmit it.

## 5. `NotificationType` additions

```csharp
AssignmentAssigned = 6,
SubmissionReviewed = 7
```

## 6. (Optional, task 1b) `DepartmentAssigner`

| Column | Type | Notes |
|---|---|---|
| `DepartmentId` | `Guid` | PK part 1 |
| `UserId` | `Guid` | PK part 2 |
| `GrantedByUserId` | `Guid` | Lead / Vice Lead who granted it |
| `GrantedAtUtc` | `timestamptz` | |
