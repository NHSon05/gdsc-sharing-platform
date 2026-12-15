# Assignment — API contract

- Prefix: `/api/v1/assignments`. Every endpoint requires an active account (`RequireActiveUser`).
- Management permission does **not** use `AdminPolicy`; the service checks `CanManageAsync(userId, departmentId)`.
- Errors are ProblemDetails. Updates use `ETag` / `If-Match`; a stale version returns `412`.
- Rate limits: submitting uses `sharing-submit`; management actions use `social-edit`.

Use the quoted assignment `version` for edits, publish, close, delete and assignee replacement. Use the submission `version` for review and resubmission. Omit `If-Match` on first submission. A second unversioned submission returns `409`. Create, detail and write responses with a version also return `ETag`.

## 1. Endpoints

| Method | Route | Permission | Result |
|---|---|---|---|
| `GET` | `/managed?status&departmentId&page&pageSize` | Manager | `200` page of assignments in departments the user manages (Admin: all) |
| `GET` | `/managed/departments` | Anyone | `200` departments the user can assign work in (empty for plain members) |
| `GET` | `/managed/departments/{departmentId}/members` | Manager of department | `200` active department members |
| `PUT` / `DELETE` | `/managed/departments/{departmentId}/assigners/{userId}` | Admin, or active Lead or Vice Lead of the department | `204` grant or revoke assigning rights |
| `POST` | `/` | Manages `departmentId` | `201` + `Location` |
| `PATCH` | `/{id}` | Manages the assignment's department | `200` |
| `DELETE` | `/{id}` | Same, `Draft` only | `204` |
| `POST` | `/{id}/publish` | Same | `200` |
| `POST` | `/{id}/close` | Same | `200` |
| `PUT` | `/{id}/assignees` | Same | `200` |
| `GET` | `/{id}/submissions` | Same | `200` one row per assignee, including those who have not submitted |
| `POST` | `/{id}/submissions/{userId}/review` | Same | `200` |
| `GET` | `/mine?state=todo\|submitted\|approved&page&pageSize` | Anyone | `200` the user's assignments with their submission state |
| `GET` | `/{id}` | Assignee or manager | `200`; anyone else gets `404` |
| `PUT` | `/{id}/submission` | Assignee | `200` |
| `GET` | `/api/v1/roadmaps/nodes/{nodeId}/assignments` | Anyone | `200` published assignments on the node that the user received or manages |

## 2. Requests

```jsonc
// POST /api/v1/assignments
{
  "departmentId": "guid",
  "roadmapNodeId": "guid | null",
  "title": "Build a REST API",
  "instructions": "markdown | null",
  "dueAtUtc": "2026-12-31T16:59:00Z",
  "assigneeIds": ["guid"]
}

// PATCH /api/v1/assignments/{id}  (all fields optional)
{ "title": "...", "instructions": "...", "dueAtUtc": "...", "roadmapNodeId": null, "departmentId": "guid", "assigneeIds": ["guid"] }

// PUT /api/v1/assignments/{id}/assignees
{ "userIds": ["guid"] }

// PUT /api/v1/assignments/{id}/submission
{ "sharingContentId": "guid | null", "url": "https://... | null", "note": "..." }

// POST /api/v1/assignments/{id}/submissions/{userId}/review
{ "decision": "Approve | RequestChanges", "note": "..." }
```

PATCH can update details and the assignee list atomically. Omitting `instructions` or `roadmapNodeId` preserves it. Sending null clears it.

## 3. Responses

Lists return `items`, `totalCount`, `page`, `pageSize` (1–100). Managed pages also include `stats` with `open`, `pendingReview` and distinct `participants` across all matching pages. Mine excludes drafts and includes changes requested in `todo`.

```jsonc
// AssignmentResponse
{
  "id": "guid",
  "department": { "id": "guid", "name": "Backend", "slug": "backend" },
  "roadmapNode": { "id": "guid", "title": "REST API", "roadmapSlug": "backend" } /* | null */,
  "title": "...",
  "instructions": "...",
  "dueAtUtc": "...",
  "status": "Draft | Published | Closed",
  "createdBy": { "id": "guid", "displayName": "...", "avatarUrl": null },
  "assigneeCount": 12,
  "submittedCount": 8,
  "pendingReviewCount": 3,
  "canManage": true,
  "isAssignee": false,
  "version": 1,
  "mySubmission": null /* SubmissionResponse | null */
}

// SubmissionResponse
{
  "user": { "id": "guid", "displayName": "...", "avatarUrl": null },
  "status": "NotSubmitted | Submitted | ChangesRequested | Approved",
  "sharingContent": { "id": "guid", "title": "...", "slug": "..." } /* | null */,
  "url": "https://...",
  "note": "...",
  "submittedAtUtc": "...",
  "isLate": false,
  "reviewNote": "...",
  "reviewedAtUtc": "...",
  "version": 0 /* null for NotSubmitted */
}
```

## 4. Error codes

| Case | Status |
|---|---|
| Invalid input (empty title, non-http/https URL, neither post nor URL) | `400` |
| Assigning someone outside the department (non-Admin) | `400` |
| Sharing post not owned by the submitter or not published | `400` |
| User does not manage the assignment's department | `403` |
| Plain member calls a management endpoint | `403` |
| Neither assignee nor manager, when reading details | `404` |
| Submitting while the assignment is not `Published` | `409` |
| Resubmitting or reviewing an `Approved` submission | `409` |
| Deleting a non-`Draft` assignment, or removing an assignee who submitted | `409` |
| `If-Match` does not match the current version | `412` |
