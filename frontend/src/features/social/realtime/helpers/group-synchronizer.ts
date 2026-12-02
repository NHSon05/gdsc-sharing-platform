import { HubConnectionState, type HubConnection } from "@microsoft/signalr";

export type GroupKind = "Content" | "Schedule";

export interface GroupEntry {
  kind: GroupKind;
  id: string;
  count: number;
}

const maxGroups = 20;
const syncDelay = 150;
const maxRetryDelay = 30_000;

function isPermanentFailure(error: unknown): boolean {
  return (
    error instanceof Error &&
    /\b(AUTH_INVALID|FORBIDDEN|GROUP_LIMIT)\b/.test(error.message)
  );
}

export function createGroupSynchronizer({
  connection,
  getGroups,
  isActive,
  onJoined,
  onWarn,
  onSynchronized,
}: {
  connection: HubConnection;
  getGroups: () => Map<string, GroupEntry>;
  isActive: () => boolean;
  onJoined: (group: GroupEntry) => void;
  onWarn: () => void;
  onSynchronized: () => void;
}) {
  const joined = new Map<string, GroupEntry>();
  let syncTimer: ReturnType<typeof setTimeout> | undefined;
  let retryTimer: ReturnType<typeof setTimeout> | undefined;
  let retryDelay = 1000;
  let generation = 0;
  let queue = Promise.resolve();

  function canSync(expectedGeneration: number) {
    return (
      expectedGeneration === generation &&
      isActive() &&
      connection.state === HubConnectionState.Connected
    );
  }

  function retry(expectedGeneration: number) {
    if (!canSync(expectedGeneration) || retryTimer) return;
    onWarn();
    retryTimer = setTimeout(() => {
      retryTimer = undefined;
      sync();
    }, retryDelay);
    retryDelay = Math.min(retryDelay * 2, maxRetryDelay);
  }

  async function synchronize(expectedGeneration: number) {
    if (!canSync(expectedGeneration)) return;
    const desired = new Map([...getGroups()].slice(0, maxGroups));
    let needsRetry = false;

    for (const [key, group] of joined) {
      if (desired.has(key)) continue;
      if (!canSync(expectedGeneration)) return;
      try {
        await connection.invoke(`Unsubscribe${group.kind}`, group.id);
        if (!canSync(expectedGeneration)) return;
        joined.delete(key);
      } catch (error) {
        needsRetry ||= !isPermanentFailure(error);
      }
    }

    for (const [key, group] of desired) {
      if (joined.has(key) || !getGroups().has(key)) continue;
      if (!canSync(expectedGeneration)) return;
      try {
        await connection.invoke(`Subscribe${group.kind}`, group.id);
      } catch (error) {
        needsRetry ||= !isPermanentFailure(error);
        continue;
      }
      if (!canSync(expectedGeneration)) return;
      joined.set(key, group);
      if (getGroups().has(key)) onJoined(group);
    }

    if (!canSync(expectedGeneration)) return;
    if (needsRetry) {
      retry(expectedGeneration);
    } else {
      retryDelay = 1000;
      onSynchronized();
    }
  }

  function sync() {
    if (retryTimer) return;
    clearTimeout(syncTimer);
    const expectedGeneration = generation;
    syncTimer = setTimeout(() => {
      queue = queue
        .then(() => synchronize(expectedGeneration))
        .catch(() => retry(expectedGeneration));
    }, syncDelay);
  }

  function reset() {
    generation++;
    joined.clear();
    clearTimeout(syncTimer);
    clearTimeout(retryTimer);
    retryTimer = undefined;
    retryDelay = 1000;
  }

  return { sync, reset };
}
