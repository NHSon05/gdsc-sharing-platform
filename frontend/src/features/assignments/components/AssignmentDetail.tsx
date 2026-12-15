"use client";

import Link from "next/link";
import { ArrowLeft, Map } from "lucide-react";
import { LoadingState } from "@/components/ui/loading-state";
import { useTranslation } from "@/core/i18n/i18n.context";
import { MarkdownViewer } from "@/features/sharing/components/common/MarkdownViewer";
import { useAssignment } from "../hooks/use-assignments";
import { AssignmentError, Due, Status } from "./Common";
import { SubmissionForm } from "./SubmissionForm";
import { Management } from "./Management";

export function AssignmentDetail({
  id,
  managed,
}: {
  id: string;
  managed: boolean;
}) {
  const {
    dict: { assignments: t },
  } = useTranslation();
  const query = useAssignment(id);
  const item = query.data;
  const node = item?.roadmapNode;
  return (
    <div className="mx-auto max-w-5xl space-y-5 py-4">
      <Link
        href={managed ? "/assignments?tab=managed" : "/assignments"}
        className="text-muted-foreground hover:text-brand inline-flex items-center gap-2 text-sm font-medium"
      >
        <ArrowLeft className="size-4" />
        {t.title}
      </Link>
      {query.isPending ? (
        <LoadingState />
      ) : query.error ? (
        <AssignmentError error={query.error} retry={query.refetch} />
      ) : (
        item && (
          <>
            <article className="bg-card space-y-5 rounded-2xl border p-5 shadow-xs sm:p-7">
              <header className="space-y-3">
                <div className="flex flex-wrap items-center gap-3 text-sm font-medium">
                  <Status value={item.status} />
                  <span>{item.department.name}</span>
                </div>
                <h1 className="text-3xl font-bold tracking-tight [overflow-wrap:anywhere]">
                  {item.title}
                </h1>
                <p className="text-muted-foreground text-sm">
                  {t.by} {item.createdBy.displayName}
                </p>
                <Due item={item} />
              </header>
              {node && (
                <Link
                  className="text-brand inline-flex items-center gap-2 text-sm font-medium hover:underline"
                  href={`/roadmaps/${encodeURIComponent(node.roadmapSlug)}?node=${node.id}`}
                >
                  <Map className="size-4" />
                  {node.title}
                </Link>
              )}
              {item.instructions && (
                <div className="border-t pt-5 [overflow-wrap:anywhere]">
                  <h2 className="mb-3 text-lg font-semibold">
                    {t.instructions}
                  </h2>
                  <MarkdownViewer content={item.instructions} />
                </div>
              )}
            </article>
            {item.isAssignee && item.status !== "Draft" && (
              <SubmissionForm item={item} />
            )}
            {item.canManage && <Management item={item} />}
          </>
        )
      )}
    </div>
  );
}
