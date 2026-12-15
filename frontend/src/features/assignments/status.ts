import type { AssignmentStatus, SubmissionStatus } from "./types";

export function dueBadge(dueAtUtc: string, now: number) {
  const remaining = Date.parse(dueAtUtc) - now;
  if (remaining < 0) return "overdue";
  if (remaining <= 48 * 60 * 60 * 1000) return "soon";
  return null;
}

export function statusLabel(
  status: AssignmentStatus,
  submission?: SubmissionStatus
) {
  if (status === "Draft") return status;
  if (submission && submission !== "NotSubmitted") return submission;
  return status === "Closed" ? "Closed" : "todo";
}
