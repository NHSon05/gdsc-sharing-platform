export const socialKeys = {
  all: ["social"] as const,
  notifications: () => ["social", "notifications"] as const,
  notificationList: (unread: boolean) =>
    ["social", "notifications", "list", unread] as const,
  unread: () => ["social", "notifications", "unread"] as const,
  comments: (id: string) => ["social", "comments", id] as const,
  commentList: (id: string, sort: string) =>
    ["social", "comments", id, sort] as const,
  saved: () => ["social", "saved"] as const,
  rsvp: (id: string) => ["social", "rsvp", id] as const,
  rsvpMine: (id: string) => ["social", "rsvp", id, "mine"] as const,
  rsvpSummary: (id: string) => ["social", "rsvp", id, "summary"] as const,
  rsvpMembers: (id: string) => ["social", "rsvp", id, "members"] as const,
  reports: () => ["social", "reports"] as const,
  reportList: (status: string, page: number) =>
    ["social", "reports", status, page] as const,
  interaction: (id: string, action: string) =>
    ["social", "interaction", id, action] as const,
};
