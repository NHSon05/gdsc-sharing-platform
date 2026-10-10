import { HubConnectionState, type HubConnection } from "@microsoft/signalr";

export type GroupKind = "Content" | "Schedule";

export interface GroupEntry {
  kind: GroupKind;
  id: string;
  count: number;
}

/**
 * Manages SignalR group subscription diffing (joined vs desired)
 * and serializes invocations through a chained Promise queue.
 */
export function createGroupSynchronizer({
  connection,
  getGroups,
  isActive,
  onWarn,
}: {
  connection: HubConnection;
  getGroups: () => Map<string, GroupEntry>;
  isActive: () => boolean;
  onWarn: () => void;
}) {
  const joined = new Map<string, { kind: GroupKind; id: string }>();
  let syncTimer: ReturnType<typeof setTimeout> | undefined;
  let queue = Promise.resolve();

  const sync = () => {
    clearTimeout(syncTimer);
    syncTimer = setTimeout(() => {
      queue = queue
        .then(async () => {
          if (
            !isActive() ||
            connection.state !== HubConnectionState.Connected
          ) {
            return;
          }
          const allEntries = [...getGroups().entries()];
          if (allEntries.length > 20) {
            console.warn(
              `[group-synchronizer] Active groups (${allEntries.length}) exceeded cap of 20. Only the first 20 will receive realtime events.`
            );
          }
          const desired = new Map(allEntries.slice(0, 20));

          for (const [key, group] of joined) {
            if (!desired.has(key)) {
              try {
                await connection.invoke(`Unsubscribe${group.kind}`, group.id);
                joined.delete(key);
              } catch (err) {
                console.warn(
                  `[group-synchronizer] Failed to unsubscribe from ${group.kind}:${group.id}:`,
                  err
                );
                joined.delete(key);
                onWarn();
              }
            }
          }

          for (const [key, group] of desired) {
            if (!joined.has(key) && isActive()) {
              try {
                await connection.invoke(`Subscribe${group.kind}`, group.id);
                joined.set(key, group);
              } catch (err) {
                console.warn(
                  `[group-synchronizer] Failed to subscribe to ${group.kind}:${group.id}:`,
                  err
                );
                onWarn();
              }
            }
          }
        })
        .catch((err) => {
          console.warn(
            "[group-synchronizer] Failed to synchronize groups:",
            err
          );
          onWarn();
        });
    }, 150);
  };

  return {
    sync,
    clearJoined: () => joined.clear(),
    cleanup: () => clearTimeout(syncTimer),
  };
}
