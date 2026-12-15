import type { ScheduleResponse } from "@/features/sharing/types/sharing.types";

export const recentWindowMs = 24 * 60 * 60 * 1000;

export function recentSessions(items: ScheduleResponse[], now: Date) {
  return items
    .filter(({ status, endsAtUtc }) => {
      const age = now.getTime() - Date.parse(endsAtUtc);
      return (
        status !== "Draft" &&
        status !== "Cancelled" &&
        age >= 0 &&
        age < recentWindowMs
      );
    })
    .sort((a, b) => Date.parse(b.endsAtUtc) - Date.parse(a.endsAtUtc));
}
