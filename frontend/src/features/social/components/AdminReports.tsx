"use client";

import { useState } from "react";
import Link from "next/link";
import { CheckCircle2, ExternalLink, Flag, XCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/ui/empty-state";
import { LoadingState } from "@/components/ui/loading-state";
import { SegmentedControl } from "@/components/ui/segmented-control";
import { useTranslation } from "@/core/i18n/i18n.context";
import { useAdminReports, useHandleReport } from "../hooks/use-social";
import type { ContentReportStatus } from "../types/social.types";
import { SocialError } from "./SocialFeedback";

const statuses: ContentReportStatus[] = ["Open", "Resolved", "Dismissed"];

export function AdminReports() {
  const { t, locale } = useTranslation();
  const [status, setStatus] = useState<ContentReportStatus>("Open");
  const [page, setPage] = useState(1);
  const reports = useAdminReports(status, page);
  const handle = useHandleReport();
  const data = reports.data;
  const totalPages = data
    ? Math.max(1, Math.ceil(data.totalCount / data.pageSize))
    : 1;

  return (
    <div className="space-y-4">
      <SegmentedControl
        label={t("report.admin.filter")}
        value={status}
        onValueChange={(value) => {
          setStatus(value);
          setPage(1);
        }}
        options={statuses.map((value) => ({
          value,
          label: t(`report.admin.status.${value}`),
          text: t(`report.admin.status.${value}`),
        }))}
      />

      <SocialError
        error={reports.error || handle.error}
        retry={() => void reports.refetch()}
      />

      {reports.isPending ? (
        <LoadingState />
      ) : !data || data.items.length === 0 ? (
        !reports.isError && (
          <EmptyState
            variant="panel"
            icon={<Flag className="size-6" />}
            title={t("report.admin.empty")}
          />
        )
      ) : (
        <ul className="space-y-3">
          {data.items.map((report) => (
            <li
              key={report.id}
              className="space-y-2 rounded-2xl border border-neutral-200 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900"
            >
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="min-w-0 space-y-1">
                  <Link
                    href={`/sharing/${report.contentSlug}`}
                    target="_blank"
                    className="inline-flex items-center gap-1 text-sm font-semibold text-neutral-900 hover:underline dark:text-white"
                  >
                    {report.contentTitle}
                    <ExternalLink className="size-3.5" aria-hidden="true" />
                  </Link>
                  <p className="text-xs text-neutral-500 dark:text-zinc-400">
                    {t("report.admin.by")} {report.reporterName} ·{" "}
                    {new Date(report.createdAtUtc).toLocaleString(
                      locale === "vi" ? "vi-VN" : "en-US"
                    )}
                  </p>
                </div>
                <Badge variant="secondary">
                  {t(`report.reasons.${report.reason}`)}
                </Badge>
              </div>
              {report.details && (
                <p className="text-sm whitespace-pre-wrap text-neutral-700 dark:text-zinc-300">
                  {report.details}
                </p>
              )}
              {report.status === "Open" && (
                <div className="flex flex-wrap justify-end gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={handle.isPending}
                    leftIcon={<XCircle className="size-3.5" />}
                    onClick={() =>
                      handle.mutate({ id: report.id, status: "Dismissed" })
                    }
                  >
                    {t("report.admin.dismiss")}
                  </Button>
                  <Button
                    variant="brand"
                    size="sm"
                    disabled={handle.isPending}
                    leftIcon={<CheckCircle2 className="size-3.5" />}
                    onClick={() =>
                      handle.mutate({ id: report.id, status: "Resolved" })
                    }
                  >
                    {t("report.admin.resolve")}
                  </Button>
                </div>
              )}
            </li>
          ))}
        </ul>
      )}

      {data && data.totalCount > data.pageSize && (
        <div className="flex items-center justify-center gap-2">
          <Button
            variant="outline"
            size="sm"
            disabled={page <= 1}
            onClick={() => setPage(page - 1)}
          >
            {t("memberDirectory.previous")}
          </Button>
          <span className="text-xs font-semibold">
            {page} / {totalPages}
          </span>
          <Button
            variant="outline"
            size="sm"
            disabled={page >= totalPages}
            onClick={() => setPage(page + 1)}
          >
            {t("memberDirectory.next")}
          </Button>
        </div>
      )}
    </div>
  );
}
