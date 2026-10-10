import type { NotificationResponse } from "../types/social.types";

export const realtimeEvents = [
  "notification.created",
  "content.interaction.updated",
  "comment.created",
  "comment.updated",
  "comment.deleted",
  "comment.hidden",
  "schedule.rsvp.updated",
] as const;

export type RealtimeEventName = (typeof realtimeEvents)[number];

export interface EventData {
  "notification.created": {
    notification: NotificationResponse;
    unreadCount: number;
  };
  "content.interaction.updated": {
    contentId: string;
    likeCount: number;
    commentCount: number;
  };
  "comment.created": { contentId: string; commentId: string };
  "comment.updated": { contentId: string; commentId: string; version: number };
  "comment.deleted": { contentId: string; commentId: string; version: number };
  "comment.hidden": { contentId: string; commentId: string; version: number };
  "schedule.rsvp.updated": {
    scheduleId: string;
    going: number;
    maybe: number;
    notGoing: number;
  };
}

export type RealtimeEnvelope<K extends RealtimeEventName = RealtimeEventName> =
  {
    [E in K]: {
      eventId: string;
      eventName: E;
      occurredAtUtc: string;
      version: 1;
      data: EventData[E];
    };
  }[K];

// Only fields validated for cache invalidation are exposed; REST owns the full notification.
type ParsedEventData = Omit<EventData, "notification.created"> & {
  "notification.created": {
    notification: Pick<NotificationResponse, "id">;
    unreadCount: number;
  };
};

export type ParsedRealtimeEvent<
  K extends RealtimeEventName = RealtimeEventName,
> = {
  [E in K]: {
    eventId: string;
    eventName: E;
    data: ParsedEventData[E];
  };
}[K];

export const isRecord = (value: unknown): value is Record<string, unknown> =>
  value !== null && typeof value === "object" && !Array.isArray(value);

export const isUuid = (value: unknown): value is string =>
  typeof value === "string" &&
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value);

export const isValidCount = (value: unknown): value is number =>
  typeof value === "number" && Number.isSafeInteger(value) && value >= 0;

const eventPayloadValidators: {
  [K in RealtimeEventName]: (
    data: Record<string, unknown>
  ) => data is ParsedEventData[K];
} = {
  "notification.created": (
    data
  ): data is ParsedEventData["notification.created"] =>
    isValidCount(data.unreadCount) &&
    isRecord(data.notification) &&
    isUuid(data.notification.id),
  "schedule.rsvp.updated": (
    data
  ): data is ParsedEventData["schedule.rsvp.updated"] =>
    isUuid(data.scheduleId) &&
    [data.going, data.maybe, data.notGoing].every(isValidCount),
  "content.interaction.updated": (
    data
  ): data is ParsedEventData["content.interaction.updated"] =>
    isUuid(data.contentId) &&
    [data.likeCount, data.commentCount].every(isValidCount),
  "comment.created": (data): data is ParsedEventData["comment.created"] =>
    isUuid(data.contentId) && isUuid(data.commentId),
  "comment.updated": (data): data is ParsedEventData["comment.updated"] =>
    isUuid(data.contentId) &&
    isUuid(data.commentId) &&
    isValidCount(data.version),
  "comment.deleted": (data): data is ParsedEventData["comment.deleted"] =>
    isUuid(data.contentId) &&
    isUuid(data.commentId) &&
    isValidCount(data.version),
  "comment.hidden": (data): data is ParsedEventData["comment.hidden"] =>
    isUuid(data.contentId) &&
    isUuid(data.commentId) &&
    isValidCount(data.version),
};

function isParsedRealtimeEvent<K extends RealtimeEventName>(
  value: unknown,
  expected: K
): value is ParsedRealtimeEvent<K> {
  return (
    isRecord(value) &&
    value.eventName === expected &&
    isUuid(value.eventId) &&
    value.version === 1 &&
    typeof value.occurredAtUtc === "string" &&
    Number.isFinite(Date.parse(value.occurredAtUtc)) &&
    isRecord(value.data) &&
    eventPayloadValidators[expected](value.data)
  );
}

export function readEvent<K extends RealtimeEventName>(
  value: unknown,
  expected: K
): ParsedRealtimeEvent<K> | null {
  return isParsedRealtimeEvent(value, expected) ? value : null;
}

/**
 * In-memory deduplicator using a FIFO Set to prevent duplicate event processing.
 */
export class EventDeduper {
  private readonly ids = new Set<string>();
  constructor(private readonly capacity = 2000) {}

  accept(id: string): boolean {
    if (this.ids.has(id)) {
      return false;
    }
    this.ids.add(id);
    if (this.ids.size > this.capacity) {
      const first = this.ids.values().next().value;
      if (first) {
        this.ids.delete(first);
      }
    }
    return true;
  }
}
