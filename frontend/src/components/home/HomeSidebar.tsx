"use client";

import { useState } from "react";
import Link from "next/link";
import { format, isValid, parseISO } from "date-fns";
import {
  ArrowRight,
  ArrowUpRight,
  BookOpen,
  CalendarDays,
  MapPin,
  Plus,
  ShieldCheck,
} from "lucide-react";
import { useTranslation } from "@/core/i18n/i18n.context";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { selectCurrentUser } from "@/core/session/session.selectors";
import { useSessionStore } from "@/core/session/session.store";
import { useRoadmapsQuery } from "@/features/roadmap/hooks/use-roadmaps-query";
import { DeliveryModeBadge } from "@/features/sharing/components/common/DeliveryModeBadge";
import { ScheduleFormDialog } from "@/features/sharing/components/schedule/ScheduleFormDialog";
import {
  getScheduleRealtimeState,
  useCurrentTime,
} from "@/features/sharing/hooks/use-schedule-realtime";
import { useSchedulesQuery } from "@/features/sharing/hooks/use-schedules-query";
import { recentSessions, recentWindowMs } from "./recent-sessions";

const panel = "min-w-0 rounded-2xl bg-card p-4 text-card-foreground";
const compactLink =
  "inline-flex items-center gap-1 rounded-md text-xs font-semibold text-brand-hover hover:underline focus-visible:outline-2 focus-visible:outline-ring dark:text-blue-300";

function UpcomingSessions() {
  const { t, locale } = useTranslation();
  const isAdmin = useSessionStore(
    (state) => state.user?.roles.includes("Admin") ?? false
  );
  const [isCreatingEvent, setIsCreatingEvent] = useState(false);
  const now = useCurrentTime();
  const windowSize = 15 * 60 * 1000;
  const bucket = Math.floor(now.getTime() / windowSize) * windowSize;
  const from = new Date(bucket).toISOString();
  const query = useSchedulesQuery(
    { from, pageSize: 3 },
    { refetchInterval: 60_000 }
  );
  const upcoming = (query.data?.items ?? []).filter(
    ({ endsAtUtc, status }) =>
      Date.parse(endsAtUtc) > now.getTime() &&
      (status === "Scheduled" || status === "Ongoing")
  );
  // Keep recent sessions from taking the three upcoming slots during API pagination.
  const recent = useSchedulesQuery(
    {
      from: new Date(bucket - recentWindowMs).toISOString(),
      to: new Date(bucket + windowSize).toISOString(),
      pageSize: 100,
    },
    { enabled: query.isSuccess && upcoming.length < 3, refetchInterval: 60_000 }
  );
  const sessions = [
    ...upcoming,
    ...recentSessions(recent.data?.items ?? [], now),
  ].slice(0, 3);
  const failed = query.isError
    ? query
    : !sessions.length && recent.isError
      ? recent
      : null;

  return (
    <section className={panel} aria-label="Upcoming">
      <div className="border-border/75 flex flex-wrap items-start justify-between gap-2 border-b pb-3">
        <h2 className="flex items-center gap-2 text-sm leading-snug font-bold">
          <CalendarDays
            aria-hidden="true"
            className="text-brand size-4 shrink-0"
          />
          {t("dashboard.upcomingSessions")}
        </h2>
        <Link
          href="/schedule"
          className={compactLink + " shrink-0"}
          aria-label="View all sharing sessions"
        >
          View all <ArrowUpRight aria-hidden="true" className="size-3.5" />
        </Link>
      </div>
      {query.isPending || (!sessions.length && recent.isLoading) ? (
        <p role="status" className="text-muted-foreground pt-3 text-sm">
          Loading sessions…
        </p>
      ) : failed ? (
        <div className="text-muted-foreground grid gap-1 pt-3 text-sm">
          <p>Unable to load sessions.</p>
          <button
            type="button"
            onClick={() => void failed.refetch()}
            className={compactLink + " w-fit cursor-pointer"}
          >
            Retry
          </button>
        </div>
      ) : sessions.length ? (
        <ul className="divide-border/70 mt-1 divide-y">
          {sessions.map((session) => {
            const startsAt = parseISO(session.startsAtUtc);
            const realtime = getScheduleRealtimeState(session, now, locale);
            return (
              <li key={session.id}>
                <Link
                  href={`/schedule?${new URLSearchParams({ id: session.id })}`}
                  className="group hover:bg-accent focus-visible:outline-ring -mx-1.5 block rounded-lg px-1.5 py-3 transition-colors focus-visible:outline-2"
                >
                  <div className="flex flex-wrap items-center gap-2">
                    <DeliveryModeBadge mode={session.deliveryMode} />
                    {realtime.isLive && (
                      <span className="text-xs font-semibold text-rose-700 dark:text-rose-300">
                        Live now
                      </span>
                    )}
                    {!realtime.isLive && (
                      <span className="text-muted-foreground text-xs">
                        {realtime.isPast
                          ? t("sharing.statusEnded")
                          : realtime.relativeTimeText}
                      </span>
                    )}
                  </div>
                  <h3 className="group-hover:text-brand-hover mt-1.5 line-clamp-2 text-sm font-bold dark:group-hover:text-blue-300">
                    {session.title}
                  </h3>
                  {isValid(startsAt) && (
                    <time
                      dateTime={session.startsAtUtc}
                      className="text-muted-foreground mt-1 block text-xs tabular-nums"
                    >
                      {format(startsAt, "EEE, dd MMM · HH:mm")}
                    </time>
                  )}
                  {session.location ? (
                    <span className="text-muted-foreground mt-1 flex items-center gap-1 text-xs">
                      <MapPin
                        aria-hidden="true"
                        className="size-3.5 shrink-0"
                      />
                      <span className="truncate">{session.location}</span>
                    </span>
                  ) : null}
                </Link>
              </li>
            );
          })}
        </ul>
      ) : (
        <EmptyState
          title={t("sharing.emptySchedules")}
          className="items-start pt-3 text-left"
          action={
            <Button
              type="button"
              size="sm"
              variant="brand"
              leftIcon={<Plus aria-hidden="true" />}
              onClick={() => setIsCreatingEvent(true)}
            >
              {t("schedule.addEvent")}
            </Button>
          }
        />
      )}
      {isCreatingEvent && (
        <ScheduleFormDialog
          isOpen
          initialType="Event"
          isAdmin={isAdmin}
          onClose={() => setIsCreatingEvent(false)}
        />
      )}
    </section>
  );
}

function ActiveRoadmaps() {
  const { t } = useTranslation();
  const query = useRoadmapsQuery({ pageSize: 3 });
  const roadmaps = query.data?.items ?? [];

  return (
    <section className={panel} aria-label={t("dashboard.activeRoadmaps")}>
      <div className="border-border/75 flex flex-wrap items-start justify-between gap-2 border-b pb-3">
        <h2 className="flex items-center gap-2 text-sm leading-snug font-bold">
          <BookOpen aria-hidden="true" className="text-brand size-4 shrink-0" />
          {t("dashboard.activeRoadmaps")}
        </h2>
        <Link
          href="/roadmaps"
          className={compactLink + " shrink-0"}
          aria-label={t("dashboard.viewAllRoadmaps")}
        >
          View all <ArrowUpRight aria-hidden="true" className="size-3.5" />
        </Link>
      </div>
      {query.isPending ? (
        <p role="status" className="text-muted-foreground pt-3 text-sm">
          Loading roadmaps…
        </p>
      ) : query.isError ? (
        <div className="text-muted-foreground grid gap-1 pt-3 text-sm">
          <p>Unable to load roadmaps.</p>
          <button
            type="button"
            onClick={() => void query.refetch()}
            className={compactLink + " w-fit cursor-pointer"}
          >
            Retry
          </button>
        </div>
      ) : roadmaps.length === 0 ? (
        <EmptyState
          title="No roadmaps available."
          className="items-start pt-3 text-left"
        />
      ) : (
        <ul className="divide-border/70 mt-1 divide-y">
          {roadmaps.map(({ id, slug, title, category }) => (
            <li key={id}>
              <Link
                href={`/roadmaps/${encodeURIComponent(slug || id)}`}
                className="hover:bg-accent focus-visible:outline-ring -mx-1.5 flex items-center justify-between gap-2 rounded-lg px-1.5 py-2.5 focus-visible:outline-2"
              >
                <span className="min-w-0">
                  <span className="block text-sm font-semibold wrap-break-word">
                    {title}
                  </span>
                </span>
                <ArrowRight
                  aria-hidden="true"
                  className="text-brand size-3.5 shrink-0"
                />
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function QuickShortcuts() {
  const { t } = useTranslation();
  const user = useSessionStore(selectCurrentUser);
  const isAdmin = user?.roles.includes("Admin");
  const links = [
    {
      href: "/schedule",
      label: t("sharing.scheduleTitle"),
      icon: CalendarDays,
    },
    ...(isAdmin
      ? [
          {
            href: "/admin/sharing/review",
            label: t("sharing.reviewQueue"),
            icon: ShieldCheck,
          },
        ]
      : []),
  ];

  return (
    <nav className={panel} aria-label="Quick shortcuts">
      <h2 className="border-border/75 border-b pb-3 text-sm font-bold">
        Quick Shortcuts
      </h2>
      <ul className="mt-2 grid gap-1">
        {links.map(({ href, label, icon: Icon }) => (
          <li key={href}>
            <Link
              href={href}
              className="hover:bg-accent focus-visible:outline-ring flex min-h-9 items-center gap-2 rounded-lg px-2 py-1.5 text-sm font-semibold focus-visible:outline-2"
            >
              <Icon aria-hidden={true} className="text-brand size-4 shrink-0" />
              <span className="flex-1">{label}</span>
              <ArrowRight
                aria-hidden="true"
                className="text-muted-foreground size-3.5 shrink-0"
              />
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}

export function HomeSidebar() {
  return (
    <aside
      aria-label="Club activity"
      className="grid min-w-0 items-start gap-4 self-start sm:grid-cols-2 lg:col-start-2 lg:row-span-2 lg:row-start-1 lg:grid-cols-1"
    >
      <UpcomingSessions />
      <ActiveRoadmaps />
      <QuickShortcuts />
    </aside>
  );
}
