import { useEffect, useState } from "react";
import Link from "next/link";
import { CalendarDays, ExternalLink } from "lucide-react";
import { useTranslation } from "@/core/i18n/i18n.context";
import { ApiError } from "@/core/http/api-error";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { dueBadge, statusLabel } from "../status";
import type { Assignment, Submission, SubmissionStatus } from "../types";

export function AssignmentError({
  error,
  retry,
  notFound,
}: {
  error: unknown;
  retry?: () => void;
  notFound?: string;
}) {
  const {
    dict: { assignments: t },
  } = useTranslation();
  if (!error) return null;
  const api = error instanceof ApiError ? error : null;
  const messages: Record<number, string> = {
    400: t.invalid,
    401: t.login,
    403: t.forbidden,
    404: notFound ?? t.missing,
    409: t.stale,
    412: t.stale,
    429: t.limited,
  };
  return (
    <div
      role="alert"
      className="flex flex-wrap items-center gap-3 rounded-xl bg-red-50 p-4 text-sm text-red-700 dark:bg-red-950 dark:text-red-200"
    >
      {messages[api?.status ?? 0] ?? t.error}
      {api?.traceId && <small className="break-all">{api.traceId}</small>}
      {retry && (
        <Button type="button" size="sm" variant="outline" onClick={retry}>
          {t.retry}
        </Button>
      )}
    </div>
  );
}

export function Status({
  value,
}: {
  value:
    ReturnType<typeof statusLabel> | SubmissionStatus | Assignment["status"];
}) {
  const {
    dict: { assignments: t },
  } = useTranslation();
  return (
    <span
      className={cn(
        "inline-flex w-fit shrink-0 rounded-full px-2.5 py-1 text-xs font-semibold",
        value === "Approved"
          ? "bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300"
          : value === "ChangesRequested"
            ? "bg-amber-100 text-amber-900 dark:bg-amber-950 dark:text-amber-300"
            : value === "Closed" ||
                value === "Draft" ||
                value === "NotSubmitted"
              ? "bg-muted text-muted-foreground"
              : "bg-blue-100 text-blue-800 dark:bg-blue-950 dark:text-blue-200"
      )}
    >
      {t[value]}
    </span>
  );
}

export function Due({ item }: { item: Assignment }) {
  const {
    locale,
    dict: { assignments: t },
  } = useTranslation();
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 60000);
    return () => clearInterval(timer);
  }, []);
  const badge =
    item.status === "Published" &&
    (!item.mySubmission || item.mySubmission.status === "ChangesRequested")
      ? dueBadge(item.dueAtUtc, now)
      : null;
  return (
    <div className="text-muted-foreground flex flex-wrap items-center gap-2 text-xs font-medium">
      <CalendarDays className="size-4" />
      <time dateTime={item.dueAtUtc}>
        {t.due}{" "}
        {new Date(item.dueAtUtc).toLocaleString(locale, {
          dateStyle: "medium",
          timeStyle: "short",
        })}
      </time>
      {badge && (
        <span
          className={
            badge === "overdue"
              ? "text-red-600 dark:text-red-400"
              : "text-amber-700 dark:text-amber-400"
          }
        >
          {t[badge]}
        </span>
      )}
      {item.mySubmission?.isLate && (
        <span className="text-red-600 dark:text-red-400">{t.late}</span>
      )}
    </div>
  );
}

export function WorkLinks({ row }: { row: Submission }) {
  const {
    dict: { assignments: t },
  } = useTranslation();
  return (
    <div className="grid gap-1 text-sm break-words">
      {row.sharingContent && (
        <Link
          className="text-brand hover:underline"
          href={"/sharing/" + encodeURIComponent(row.sharingContent.slug)}
        >
          {row.sharingContent.title}
        </Link>
      )}
      {row.url && /^https?:\/\//i.test(row.url) && (
        <a
          className="text-brand inline-flex items-center gap-1 hover:underline"
          href={row.url}
          target="_blank"
          rel="noopener noreferrer"
        >
          {t.url} <ExternalLink className="size-3" />
        </a>
      )}
      {row.note && (
        <p className="text-muted-foreground [overflow-wrap:anywhere] whitespace-pre-wrap">
          {row.note}
        </p>
      )}
    </div>
  );
}
