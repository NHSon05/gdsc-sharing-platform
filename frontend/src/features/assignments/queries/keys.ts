import type { ListFilter } from "../types";
export const assignmentKeys = {
  all: ["assignments"] as const,
  list: (filter: ListFilter) => ["assignments", "list", filter] as const,
  detail: (id: string) => ["assignments", "detail", id] as const,
  departments: ["assignments", "departments"] as const,
  members: (id: string) => ["assignments", "members", id] as const,
  submissions: (id: string) => ["assignments", "submissions", id] as const,
};
