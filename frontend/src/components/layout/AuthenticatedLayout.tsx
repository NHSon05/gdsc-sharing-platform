"use client";

import { useEffect, type ReactNode } from "react";
import { usePathname, useRouter } from "next/navigation";
import { useSessionStore } from "@/core/session/session.store";
import { selectCurrentUser } from "@/core/session/session.selectors";
import { useCurrentUserQuery } from "@/features/auth/hooks/use-current-user-query";
import type { CurrentUserDto } from "@/features/auth/types/auth.types";
import { RealtimeStatus } from "@/features/social";
import { cn } from "@/lib/utils";
import { AppSidebar } from "./AppSidebar";
import { AppTopBar } from "./AppTopBar";
import { PageEntrance } from "./PageEntrance";
import { PageLoading } from "./PageLoading";

interface AuthenticatedLayoutProps {
  children: ReactNode;
  user?: CurrentUserDto | null;
  requiredRole?: string;
}

export function AuthenticatedLayout({
  children,
  user: initialUser,
  requiredRole,
}: AuthenticatedLayoutProps) {
  const router = useRouter();
  const pathname = usePathname();
  const query = useCurrentUserQuery(initialUser);
  const storeUser = useSessionStore(selectCurrentUser);
  const status = useSessionStore((state) => state.status);
  const user =
    query.error || status === "unauthenticated"
      ? null
      : query.data || storeUser;
  const denied = Boolean(
    user && requiredRole && !user.roles.includes(requiredRole)
  );
  useEffect(() => {
    if (
      status === "unauthenticated" ||
      query.error?.status === 401 ||
      query.error?.status === 403
    ) {
      router.replace(
        "/login?returnUrl=" +
          encodeURIComponent(pathname + window.location.search)
      );
    } else if (denied) router.replace("/403");
  }, [query.error, denied, pathname, router, status]);

  if (query.error && query.error.status !== 401 && query.error.status !== 403) {
    return (
      <div role="alert" className="p-8">
        Unable to load your session.{" "}
        <button onClick={() => void query.refetch()}>Retry</button>
      </div>
    );
  }
  if (!user || denied) return <PageLoading message="Loading session…" />;

  const isHome = pathname === "/";

  return (
    <div className="text-foreground dark:bg-background min-h-dvh bg-neutral-100/80">
      <a
        href="#main-content"
        className="focus:bg-card focus:outline-ring sr-only focus:not-sr-only focus:absolute focus:top-2 focus:left-2 focus:z-50 focus:rounded-lg focus:px-4 focus:py-2 focus:font-semibold focus:outline-2"
      >
        Skip to content
      </a>
      <AppTopBar user={user} />
      <div
        className={cn(
          "grid items-start gap-5 px-4 py-5 sm:px-6 lg:grid-cols-[minmax(0,20%)_minmax(0,60%)] lg:justify-center lg:px-8 lg:py-6",
          isHome &&
            "lg:[--home-column-gap:--spacing(5)] xl:[--home-column-gap:--spacing(6)]"
        )}
      >
        <aside
          aria-label="Member sidebar"
          className="sticky top-22 hidden max-h-[calc(100dvh-6.5rem)] overflow-y-auto pb-2 lg:block"
        >
          <AppSidebar user={user} />
        </aside>
        <div id="main-content" tabIndex={-1} className="min-w-0">
          <RealtimeStatus />
          <PageEntrance as="main" className="min-w-0">
            {children}
          </PageEntrance>
        </div>
      </div>
    </div>
  );
}
