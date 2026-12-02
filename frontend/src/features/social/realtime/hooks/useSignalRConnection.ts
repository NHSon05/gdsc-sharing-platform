"use client";
import { useEffect, useState } from "react";
import {
  HubConnection,
  HubConnectionBuilder,
  HubConnectionState,
  HttpTransportType,
  LogLevel,
} from "@microsoft/signalr";
import type { QueryClient } from "@tanstack/react-query";
import { useSessionStore } from "@/core/session/session.store";
import { BffSignalRHttpClient } from "@/core/realtime/signalr-client";
import { EventDeduper } from "../events";
import {
  attachRealtimeEventHandlers,
  refetchAllRealtimeQueries,
} from "../helpers/event-invalidator";
import {
  createGroupSynchronizer,
  type GroupEntry,
} from "../helpers/group-synchronizer";

// Serialize StrictMode cleanup and user switches before opening the next connection.
let previousStop = Promise.resolve();

function stopConnectionWithTimeout(
  connection: HubConnection,
  timeoutMs = 3000
): Promise<void> {
  return Promise.race([
    connection.stop(),
    new Promise<void>((resolve) => setTimeout(resolve, timeoutMs)),
  ]);
}

interface UseSignalRConnectionOptions {
  userId?: string;
  revision: number;
  cache: QueryClient;
  groupsRef: React.RefObject<Map<string, GroupEntry>>;
  synchronizeRef: React.RefObject<() => void>;
}

/**
 * Manages the full SignalR HubConnection lifecycle:
 * automatic reconnection, backoff retries, offline/online synchronization, and cleanup.
 */
export function useSignalRConnection({
  userId,
  revision,
  cache,
  groupsRef,
  synchronizeRef,
}: UseSignalRConnectionOptions) {
  const [delayed, setDelayed] = useState(false);

  useEffect(() => {
    if (!userId) return;
    let disposed = false;
    let retry: ReturnType<typeof setTimeout> | undefined;
    let warning: ReturnType<typeof setTimeout> | undefined;
    let failures = 0;

    const dedupe = new EventDeduper();
    const connection = new HubConnectionBuilder()
      .withUrl("/api/realtime", {
        transport:
          HttpTransportType.ServerSentEvents | HttpTransportType.LongPolling,
        httpClient: new BffSignalRHttpClient(userId, revision),
        withCredentials: true,
      })
      .configureLogging(LogLevel.None)
      .withAutomaticReconnect([0, 2000, 10000, 30000])
      .build();

    const active = () =>
      !disposed &&
      useSessionStore.getState().user?.id === userId &&
      useSessionStore.getState().revision === revision;

    const warnLater = () => {
      if (!warning) {
        warning = setTimeout(() => {
          if (active()) setDelayed(true);
        }, 15000);
      }
    };

    const markHealthy = () => {
      if (!active()) return;
      clearTimeout(warning);
      warning = undefined;
      setDelayed(false);
    };

    const invalidation = attachRealtimeEventHandlers({
      connection,
      dedupe,
      cache,
      isActive: active,
    });

    const groupSync = createGroupSynchronizer({
      connection,
      getGroups: () => groupsRef.current,
      isActive: active,
      onJoined: invalidation.refreshGroup,
      onWarn: warnLater,
      onSynchronized: markHealthy,
    });
    synchronizeRef.current = groupSync.sync;

    const ready = () => {
      if (!active()) return;
      failures = 0;
      markHealthy();
      groupSync.reset();
      groupSync.sync();
      refetchAllRealtimeQueries(cache);
    };

    const start = async () => {
      await previousStop;
      if (!active() || connection.state !== HubConnectionState.Disconnected) {
        return;
      }
      try {
        await connection.start();
        ready();
      } catch {
        if (active()) {
          warnLater();
          const delay = Math.min(30000, 1000 * 2 ** Math.min(failures++, 5));
          retry = setTimeout(() => void start(), delay);
        }
      }
    };

    connection.onreconnecting(() => {
      if (!active()) return;
      groupSync.reset();
      warnLater();
      refetchAllRealtimeQueries(cache);
    });

    connection.onreconnected(ready);

    connection.onclose(() => {
      if (active()) {
        warnLater();
        refetchAllRealtimeQueries(cache);
        const delay = Math.min(30000, 1000 * 2 ** Math.min(failures++, 5));
        retry = setTimeout(() => void start(), delay);
      }
    });

    const online = () => {
      refetchAllRealtimeQueries(cache);
      if (connection.state === HubConnectionState.Disconnected) {
        clearTimeout(retry);
        void start();
      }
    };

    window.addEventListener("online", online);
    warnLater();
    void start();

    return () => {
      disposed = true;
      synchronizeRef.current = () => {};
      clearTimeout(retry);
      clearTimeout(warning);
      groupSync.reset();
      invalidation.cleanup();
      previousStop = previousStop
        .then(() => stopConnectionWithTimeout(connection))
        .catch(() => {});
    };
  }, [userId, revision, cache, groupsRef, synchronizeRef]);

  return { delayed };
}
