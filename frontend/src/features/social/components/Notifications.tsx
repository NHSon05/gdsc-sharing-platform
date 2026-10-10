"use client";

import React, { useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { Popover } from "@base-ui/react/popover";
import {
  Bell,
  Check,
  CheckCheck,
  Heart,
  MessageSquare,
  Calendar,
  ArrowRight,
  Inbox,
  CheckCircle2,
  Loader2,
} from "lucide-react";
import { formatDistanceToNow, parseISO } from "date-fns";
import { vi, enUS } from "date-fns/locale";
import { Button } from "@/components/ui/button";
import { useTranslation } from "@/core/i18n/i18n.context";
import {
  useMarkRead,
  useNotifications,
  useUnreadCount,
} from "../hooks/use-social";
import type { NotificationResponse, NotificationType } from "../types/social.types";
import { notificationRoute } from "../utils/notification-route";
import { LoadMore, SocialError } from "./SocialFeedback";

function getNotificationIcon(type: NotificationType) {
  switch (type) {
    case "ContentLiked":
      return <Heart className="size-4 text-rose-500 fill-rose-500/20" />;
    case "ContentCommented":
    case "CommentReplied":
      return <MessageSquare className="size-4 text-brand fill-brand/20" />;
    case "ScheduleUpdated":
      return <Calendar className="size-4 text-amber-500" />;
    case "ScheduleCancelled":
      return <Calendar className="size-4 text-rose-500" />;
    default:
      return <Bell className="size-4 text-neutral-500" />;
  }
}

function formatNotificationTime(dateStr: string, locale: string) {
  try {
    return formatDistanceToNow(parseISO(dateStr), {
      addSuffix: true,
      locale: locale === "vi" ? vi : enUS,
    });
  } catch {
    return new Date(dateStr).toLocaleDateString(
      locale === "vi" ? "vi-VN" : "en-US"
    );
  }
}

function NotificationItem({
  notification: n,
  onNavigate,
}: {
  notification: NotificationResponse;
  onNavigate?: () => void;
}) {
  const router = useRouter();
  const { t, locale } = useTranslation();
  const read = useMarkRead();
  const route = notificationRoute(n.route);

  const open = async () => {
    try {
      if (!n.isRead) await read.mutateAsync(n.id);
      if (route) {
        onNavigate?.();
        router.push(route);
      }
    } catch {
      // Keep the notification visible and allow retry.
    }
  };

  const handleMarkRead = (e: React.MouseEvent) => {
    e.stopPropagation();
    read.mutate(n.id);
  };

  const timeAgo = formatNotificationTime(n.createdAtUtc, locale);

  return (
    <li
      className={`group relative flex items-start gap-3 rounded-xl border p-3.5 transition-all duration-200 ${
        n.isRead
          ? "border-neutral-200/70 bg-white hover:bg-neutral-50/60 dark:border-zinc-800/80 dark:bg-zinc-900/60 dark:hover:bg-zinc-800/40"
          : "border-brand-border/40 bg-brand-muted/25 shadow-2xs hover:bg-brand-muted/40 dark:border-brand-border/30 dark:bg-brand-muted/10 dark:hover:bg-brand-muted/20"
      }`}
    >
      {/* Icon Badge */}
      <div className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-lg bg-neutral-100 dark:bg-zinc-800">
        {getNotificationIcon(n.type)}
      </div>

      {/* Main Content */}
      <button
        type="button"
        disabled={read.isPending}
        onClick={() => void open()}
        className="min-w-0 flex-1 cursor-pointer text-left focus-visible:outline-2 focus-visible:outline-ring"
      >
        <div className="flex items-center gap-2">
          {!n.isRead && (
            <span
              aria-label="Unread"
              className="inline-block size-2 shrink-0 rounded-full bg-brand"
            />
          )}
          <span
            className={`truncate text-sm ${
              n.isRead
                ? "font-medium text-neutral-800 dark:text-zinc-200"
                : "font-bold text-neutral-900 dark:text-white"
            }`}
          >
            {n.title}
          </span>
        </div>

        <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-neutral-600 dark:text-zinc-400">
          {n.message}
        </p>

        <time
          className="mt-2 block text-[11px] text-neutral-400 dark:text-zinc-500"
          dateTime={n.createdAtUtc}
        >
          {timeAgo}
        </time>
      </button>

      {/* Mark As Read Button for Unread Items */}
      {!n.isRead && (
        <Button
          size="icon"
          variant="ghost"
          disabled={read.isPending}
          onClick={handleMarkRead}
          title={t("notifications.markAsRead")}
          aria-label={t("notifications.markAsRead")}
          className="size-7 shrink-0 rounded-lg text-neutral-400 opacity-80 transition-opacity hover:bg-neutral-200/60 hover:text-neutral-900 group-hover:opacity-100 dark:text-zinc-500 dark:hover:bg-zinc-800 dark:hover:text-zinc-200"
        >
          {read.isPending ? (
            <Loader2 className="size-3.5 animate-spin" />
          ) : (
            <Check className="size-3.5" />
          )}
        </Button>
      )}

      <SocialError error={read.error} />
    </li>
  );
}

function NotificationList({
  unread = false,
  compact = false,
  onNavigate,
}: {
  unread?: boolean;
  compact?: boolean;
  onNavigate?: () => void;
}) {
  const { t } = useTranslation();
  const query = useNotifications(unread);
  const items = [
    ...new Map(
      (query.data?.pages.flatMap((p) => p.items) ?? []).map((n) => [n.id, n])
    ).values(),
  ];

  return (
    <div className="space-y-3">
      {query.isPending && (
        <div className="flex items-center justify-center gap-2 p-8 text-xs text-neutral-400">
          <Loader2 className="size-4 animate-spin text-brand" />
          <span>{t("notifications.loading")}</span>
        </div>
      )}

      <SocialError error={query.error} retry={() => void query.refetch()} />

      {!query.isPending && !query.isError && items.length === 0 && (
        <div className="flex flex-col items-center justify-center p-8 text-center">
          {unread ? (
            <CheckCircle2 className="size-10 text-emerald-500/70" />
          ) : (
            <Inbox className="size-10 text-neutral-300 dark:text-zinc-700" />
          )}
          <p className="mt-3 text-sm font-semibold text-neutral-700 dark:text-zinc-300">
            {unread
              ? t("notifications.allCaughtUp")
              : t("notifications.noNotifications")}
          </p>
        </div>
      )}

      <ul className="space-y-2">
        {(compact ? items.slice(0, 5) : items).map((n) => (
          <NotificationItem
            key={n.id}
            notification={n}
            onNavigate={onNavigate}
          />
        ))}
      </ul>

      {!compact && (
        <LoadMore
          available={query.hasNextPage}
          pending={query.isFetchingNextPage}
          onClick={() => void query.fetchNextPage()}
        />
      )}
    </div>
  );
}

export function NotificationBell() {
  const [open, setOpen] = useState(false);
  const { t } = useTranslation();
  const unread = useUnreadCount();
  const markAll = useMarkRead();
  const count = unread.data?.count ?? 0;

  return (
    <Popover.Root open={open} onOpenChange={setOpen}>
      <Popover.Trigger
        className="relative flex size-9 cursor-pointer items-center justify-center rounded-xl border border-neutral-200/80 bg-white text-neutral-700 shadow-2xs transition-colors hover:bg-neutral-100 hover:text-neutral-900 focus-visible:outline-2 focus-visible:outline-ring dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800"
        aria-label={`${t("notifications.title")}${
          count > 0 ? `, ${count} ${t("notifications.unread")}` : ""
        }`}
      >
        <Bell className="size-4.5" />
        {count > 0 && (
          <span
            aria-hidden="true"
            className="absolute -top-1 -right-1 flex h-4.5 min-w-4.5 items-center justify-center rounded-full bg-rose-500 px-1 text-[10px] font-bold text-white shadow-xs"
          >
            {count > 3 ? "3+" : count}
          </span>
        )}
      </Popover.Trigger>

      <Popover.Portal>
        <Popover.Positioner side="bottom" align="end" sideOffset={10} className="z-50">
          <Popover.Popup className="max-h-[80dvh] w-[min(24rem,calc(100vw-2rem))] overflow-y-auto rounded-2xl border border-neutral-200/80 bg-white/95 p-4 shadow-xl backdrop-blur-xl dark:border-zinc-800 dark:bg-zinc-900/95">
            {/* Popover Header */}
            <div className="mb-3 flex items-center justify-between gap-2 border-b border-neutral-100 pb-3 dark:border-zinc-800">
              <div className="flex items-center gap-2">
                <Popover.Title className="text-sm font-bold text-neutral-900 dark:text-white">
                  {t("notifications.title")}
                </Popover.Title>
                {count > 0 && (
                  <span className="rounded-full bg-brand-muted px-2 py-0.5 text-[10px] font-semibold text-brand">
                    {count > 3 ? "3+" : count} {t("notifications.unread")}
                  </span>
                )}
              </div>

              {count > 0 && (
                <Button
                  size="sm"
                  variant="ghost"
                  disabled={markAll.isPending}
                  onClick={() => markAll.mutate(undefined)}
                  className="h-7 px-2 text-xs text-neutral-500 hover:text-brand dark:text-zinc-400"
                >
                  <CheckCheck className="mr-1 size-3.5" />
                  <span>{t("notifications.markAllAsRead")}</span>
                </Button>
              )}
            </div>

            <SocialError
              error={unread.error}
              retry={() => void unread.refetch()}
            />

            {open && (
              <NotificationList
                compact
                onNavigate={() => setOpen(false)}
              />
            )}

            {/* Popover Footer */}
            <div className="mt-3 border-t border-neutral-100 pt-3 text-center dark:border-zinc-800">
              <Link
                href="/notifications"
                onClick={() => setOpen(false)}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-brand transition-colors hover:underline"
              >
                <span>{t("notifications.viewAll")}</span>
                <ArrowRight className="size-3" />
              </Link>
            </div>
          </Popover.Popup>
        </Popover.Positioner>
      </Popover.Portal>
    </Popover.Root>
  );
}

export function NotificationsPage() {
  const params = useSearchParams();
  const { t } = useTranslation();
  const unread = params.get("filter") === "unread";
  const mark = useMarkRead();
  const unreadCountQuery = useUnreadCount();
  const count = unreadCountQuery.data?.count ?? 0;

  return (
    <section className="mx-auto max-w-3xl space-y-6 p-4 sm:p-8">
      {/* Header Row */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-neutral-200/80 pb-6 dark:border-zinc-800">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-neutral-900 sm:text-3xl dark:text-white">
            {t("notifications.title")}
          </h1>
          <p className="mt-1 text-sm text-neutral-500 dark:text-zinc-400">
            {t("notifications.title")} GDSC Platform
          </p>
        </div>

        <Button
          variant="outline"
          size="sm"
          disabled={mark.isPending}
          onClick={() => mark.mutate(undefined)}
          className="gap-1.5 text-xs font-semibold"
        >
          {mark.isPending ? (
            <Loader2 className="size-3.5 animate-spin" />
          ) : (
            <CheckCheck className="size-3.5 text-emerald-600" />
          )}
          <span>{t("notifications.markAllAsRead")}</span>
        </Button>
      </div>

      {/* Filter Tabs */}
      <nav
        aria-label="Notification filter"
        className="flex items-center gap-2 border-b border-neutral-100 pb-3 text-sm dark:border-zinc-800"
      >
        <Link
          href="/notifications"
          aria-current={!unread ? "page" : undefined}
          className={`rounded-full px-4 py-1.5 text-xs font-semibold transition-all ${
            !unread
              ? "bg-brand text-brand-foreground shadow-xs"
              : "text-neutral-500 hover:bg-neutral-100 hover:text-neutral-900 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-white"
          }`}
        >
          {t("notifications.all")}
        </Link>
        <Link
          href="/notifications?filter=unread"
          aria-current={unread ? "page" : undefined}
          className={`flex items-center gap-1.5 rounded-full px-4 py-1.5 text-xs font-semibold transition-all ${
            unread
              ? "bg-brand text-brand-foreground shadow-xs"
              : "text-neutral-500 hover:bg-neutral-100 hover:text-neutral-900 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-white"
          }`}
        >
          <span>{t("notifications.unread")}</span>
          {count > 0 && (
            <span
              className={`rounded-full px-1.5 py-0.2 text-[10px] font-bold ${
                unread
                  ? "bg-white/20 text-white"
                  : "bg-rose-500 text-white"
              }`}
            >
              {count > 3 ? "3+" : count}
            </span>
          )}
        </Link>
      </nav>

      <SocialError error={mark.error} />
      <NotificationList unread={unread} />
    </section>
  );
}
