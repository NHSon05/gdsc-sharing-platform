"use client";
import React from "react";
import { QueryProvider } from "@/core/query/query-provider";
import { I18nProvider } from "@/core/i18n/i18n.context";
import { SessionBoundary } from "@/features/auth/components/session-boundary";
import { RealtimeProvider } from "@/features/social/realtime/RealtimeProvider";

export function AppProviders({ children }: { children: React.ReactNode }) {
  return (
    <QueryProvider>
      <SessionBoundary>
        <I18nProvider>
          <RealtimeProvider>{children}</RealtimeProvider>
        </I18nProvider>
      </SessionBoundary>
    </QueryProvider>
  );
}
