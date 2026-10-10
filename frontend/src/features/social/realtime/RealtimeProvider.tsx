"use client";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
} from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useSessionStore } from "@/core/session/session.store";
import { useTranslation } from "@/core/i18n/i18n.context";
import type { GroupEntry, GroupKind } from "./helpers/group-synchronizer";
import { useSignalRConnection } from "./hooks/useSignalRConnection";

export type { GroupKind };

interface RealtimeContextValue {
  subscribe: (kind: GroupKind, id: string) => () => void;
  delayed: boolean;
}

const RealtimeContext = createContext<RealtimeContextValue>({
  subscribe: () => () => {},
  delayed: false,
});

export function RealtimeProvider({ children }: { children: React.ReactNode }) {
  const cache = useQueryClient();
  const userId = useSessionStore((state) =>
    state.status === "authenticated" ? state.user?.id : undefined
  );
  const revision = useSessionStore((state) => state.revision);
  const groups = useRef(new Map<string, GroupEntry>());
  const synchronize = useRef<() => void>(() => {});

  const subscribe = useCallback((kind: GroupKind, id: string) => {
    const key = `${kind}:${id}`;
    const entry = groups.current.get(key) ?? { kind, id, count: 0 };
    entry.count++;
    groups.current.set(key, entry);
    synchronize.current();
    return () => {
      entry.count--;
      if (entry.count === 0) groups.current.delete(key);
      synchronize.current();
    };
  }, []);

  const { delayed } = useSignalRConnection({
    userId,
    revision,
    cache,
    groupsRef: groups,
    synchronizeRef: synchronize,
  });

  const value = useMemo(
    () => ({ subscribe, delayed: Boolean(userId) && delayed }),
    [subscribe, delayed, userId]
  );

  return (
    <RealtimeContext.Provider value={value}>
      {children}
    </RealtimeContext.Provider>
  );
}

export function useRealtimeGroup(
  kind: GroupKind,
  id: string | undefined,
  enabled = true
) {
  const { subscribe } = useContext(RealtimeContext);
  useEffect(() => {
    if (id && enabled) return subscribe(kind, id);
  }, [subscribe, kind, id, enabled]);
}

export function RealtimeStatus() {
  const { delayed } = useContext(RealtimeContext);
  const { t } = useTranslation();
  if (!delayed) return null;
  return (
    <aside
      role="status"
      aria-live="polite"
      className="flex items-center justify-center gap-2 border-b border-amber-200/60 bg-amber-50/90 px-4 py-1.5 text-xs font-medium text-amber-800 backdrop-blur-xs transition-all dark:border-amber-900/50 dark:bg-amber-950/50 dark:text-amber-300"
    >
      <span className="size-2 animate-pulse rounded-full bg-amber-500" />
      <span>
        {t("realtime.syncingStatus") ||
          "Syncing again… You can continue using the app."}
      </span>
    </aside>
  );
}
