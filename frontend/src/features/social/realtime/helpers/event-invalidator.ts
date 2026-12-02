import type { HubConnection } from "@microsoft/signalr";
import type { QueryClient } from "@tanstack/react-query";
import { sharingKeys } from "@/features/sharing";
import { socialKeys } from "../../queries/social.keys";
import { EventDeduper, readEvent, realtimeEvents } from "../events";
import type { GroupEntry } from "./group-synchronizer";

/**
 * Safely resolves the query key for a given pending invalidation tag.
 * Avoids magic string offsets and ensures safe prefix matching.
 */
export function getQueryKeyForPendingKey(
  key: string
): readonly unknown[] | null {
  if (key === "notifications") {
    return socialKeys.notifications();
  }
  if (key === "contents") {
    return sharingKeys.contents.all();
  }
  if (key === "saved") {
    return socialKeys.saved();
  }
  if (key.startsWith("comments:")) {
    return socialKeys.comments(key.slice("comments:".length));
  }
  if (key.startsWith("schedule:")) {
    return socialKeys.rsvp(key.slice("schedule:".length));
  }
  return null;
}

/**
 * Invalidates all query keys represented in the pending set.
 */
export function invalidatePendingKeys(
  pending: Set<string>,
  cache: QueryClient
): void {
  for (const key of pending) {
    const queryKey = getQueryKeyForPendingKey(key);
    if (queryKey) {
      void cache.invalidateQueries({ queryKey });
    }
  }
}

/**
 * Invalidation on reconnect / online events to ensure local state reflects server state.
 */
export function refetchAllRealtimeQueries(cache: QueryClient): void {
  void cache.invalidateQueries({ queryKey: socialKeys.all });
  void cache.invalidateQueries({ queryKey: sharingKeys.contents.all() });
  void cache.invalidateQueries({ queryKey: sharingKeys.schedules.all() });
}

/**
 * Attaches SignalR realtime event handlers, dedupes incoming events,
 * and batches burst invalidations with a 150ms debounce window.
 */
export function attachRealtimeEventHandlers({
  connection,
  dedupe,
  cache,
  isActive,
}: {
  connection: HubConnection;
  dedupe: EventDeduper;
  cache: QueryClient;
  isActive: () => boolean;
}) {
  const pending = new Set<string>();
  let flushTimer: ReturnType<typeof setTimeout> | undefined;

  function flushSoon() {
    if (flushTimer) return;
    flushTimer = setTimeout(() => {
      flushTimer = undefined;
      if (!isActive()) return;
      invalidatePendingKeys(pending, cache);
      pending.clear();
    }, 150);
  }

  function refreshGroup({ kind, id }: Pick<GroupEntry, "kind" | "id">) {
    if (kind === "Schedule") {
      pending.add(`schedule:${id}`);
    } else {
      pending.add("contents");
      pending.add("saved");
      pending.add(`comments:${id}`);
    }
    flushSoon();
  }

  const handlers = realtimeEvents.map((name) => {
    const handler = (value: unknown) => {
      if (!isActive()) return;
      const event = readEvent(value, name);
      if (!event || !dedupe.accept(event.eventId)) return;

      if (event.eventName === "notification.created") {
        pending.add("notifications");
        flushSoon();
      } else if (event.eventName === "schedule.rsvp.updated") {
        refreshGroup({ kind: "Schedule", id: event.data.scheduleId });
      } else {
        refreshGroup({ kind: "Content", id: event.data.contentId });
      }
    };

    connection.on(name, handler);
    return { name, handler };
  });

  return {
    refreshGroup,
    cleanup() {
      clearTimeout(flushTimer);
      for (const { name, handler } of handlers) {
        connection.off(name, handler);
      }
    },
  };
}
