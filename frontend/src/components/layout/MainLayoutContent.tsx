"use client";

import type { ReactNode } from "react";
import { usePathname } from "next/navigation";
import { selectIsAuthenticated } from "@/core/session/session.selectors";
import { useSessionStore } from "@/core/session/session.store";
import type { CurrentUserDto } from "@/features/auth/types/auth.types";
import { AuthenticatedLayout } from "./AuthenticatedLayout";

export function MainLayoutContent({
  children,
  publicHome,
  user,
}: {
  children: ReactNode;
  publicHome: ReactNode;
  user: CurrentUserDto | null;
}) {
  const pathname = usePathname();
  const isAuthenticated = useSessionStore(selectIsAuthenticated);

  if (pathname === "/" && publicHome && !isAuthenticated) return publicHome;

  return <AuthenticatedLayout user={user}>{children}</AuthenticatedLayout>;
}
