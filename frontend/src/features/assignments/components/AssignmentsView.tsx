"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  ArrowUpRight,
  BookOpenCheck,
  ClipboardCheck,
  FileText,
  Plus,
  Users,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { LoadingState } from "@/components/ui/loading-state";
import { Pagination } from "@/components/ui/pagination";
import { SegmentedControl } from "@/components/ui/segmented-control";
import { useTranslation } from "@/core/i18n/i18n.context";
import { useAssignments, useDepartments } from "../hooks/use-assignments";
import { statusLabel } from "../status";
import type { ListFilter } from "../types";
import { AssignmentError, Due, Status } from "./Common";
import { AssignmentEditor } from "./AssignmentEditor";

export function AssignmentsView() {
  const {
    dict: { assignments: t },
  } = useTranslation();
  const router = useRouter();
  const params = useSearchParams();
  const departments = useDepartments();
  const canManage = !!departments.data?.length;
  const manage = params.get("tab") === "managed" && canManage;
  const filter = params.get("state");
  const state =
    filter === "approved" || filter === "submitted" ? filter : "todo";
  const requested = Number(params.get("page"));
  const page =
    Number.isInteger(requested) && requested > 0 && requested <= 100000
      ? requested
      : 1;
  const list = useAssignments(
    { page, state: manage ? "managed" : state },
    params.get("tab") !== "managed" || departments.isSuccess
  );
  const [create, setCreate] = useState(false);
  const stats = list.data?.stats;
  function show(next: ListFilter["state"], page = 1) {
    const query = new URLSearchParams(
      next === "managed" ? { tab: next } : { state: next }
    );
    if (page > 1) query.set("page", String(page));
    router.replace("/assignments?" + query, { scroll: false });
  }
  return (
    <div className="mx-auto max-w-6xl space-y-6 py-4">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">{t.title}</h1>
          <p className="text-muted-foreground mt-2 text-sm">
            {manage ? t.manageIntro : t.intro}
          </p>
        </div>
        {manage && (
          <Button variant="brand" onClick={() => setCreate(true)}>
            <Plus />
            {t.create}
          </Button>
        )}
      </header>
      <AssignmentError
        error={list.error ?? departments.error}
        notFound={t.unavailable}
        retry={() => {
          if (departments.isError) void departments.refetch();
          if (list.isError && list.isEnabled) void list.refetch();
        }}
      />
      {canManage && (
        <nav
          aria-label={t.title}
          className="flex gap-6 border-b text-sm font-semibold"
        >
          {(["mine", "managed"] as const).map((tab) => (
            <button
              key={tab}
              aria-pressed={manage === (tab === "managed")}
              className="text-muted-foreground aria-pressed:border-brand aria-pressed:text-brand cursor-pointer border-b-2 border-transparent pb-3"
              onClick={() => show(tab === "managed" ? "managed" : state)}
            >
              {t[tab]}
            </button>
          ))}
        </nav>
      )}
      {!manage && (
        <SegmentedControl
          label={t.filter}
          value={state}
          onValueChange={(next) => show(next)}
          options={(["todo", "submitted", "approved"] as const).map(
            (value) => ({ value, label: t[value], text: t[value] })
          )}
        />
      )}
      {stats && (
        <div className="grid gap-3 sm:grid-cols-3">
          {(
            [
              ["open", FileText, "text-blue-500"],
              ["pendingReview", ClipboardCheck, "text-amber-500"],
              ["participants", Users, "text-emerald-500"],
            ] as const
          ).map(([key, Icon, color]) => (
            <section
              key={key}
              className="bg-card grid grid-cols-[1fr_auto] items-center gap-2 rounded-2xl border p-4 shadow-xs"
            >
              <h2 className="text-muted-foreground text-sm">
                {t[key === "pendingReview" ? "pending" : key]}
              </h2>
              <Icon className={color} />
              <strong className="text-3xl">{stats[key]}</strong>
            </section>
          ))}
        </div>
      )}
      {list.isLoading ||
      (departments.isPending && params.get("tab") === "managed") ? (
        <LoadingState />
      ) : (
        list.isSuccess && (
          <>
            {!list.data.items.length ? (
              <EmptyState
                variant="panel"
                icon={<BookOpenCheck />}
                title={t.empty}
                description={manage ? t.emptyManage : t.emptyMine}
              />
            ) : (
              <div className="grid gap-4 xl:grid-cols-2">
                {list.data.items.map((item) => (
                  <Link
                    key={item.id}
                    href={
                      "/assignments/" + item.id + (manage ? "?tab=managed" : "")
                    }
                    className="bg-card hover:border-brand/60 focus-visible:ring-brand group flex min-w-0 flex-col gap-4 rounded-2xl border p-5 shadow-xs focus-visible:ring-2 motion-safe:transition-colors"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-muted-foreground text-xs font-semibold">
                        {item.department.name}
                      </span>
                      <Status
                        value={
                          manage
                            ? item.status
                            : statusLabel(
                                item.status,
                                item.mySubmission?.status
                              )
                        }
                      />
                    </div>
                    <h2 className="group-hover:text-brand flex flex-1 items-start justify-between gap-3 text-lg font-semibold tracking-tight [overflow-wrap:anywhere]">
                      {item.title}
                      <ArrowUpRight className="text-muted-foreground size-5 shrink-0" />
                    </h2>
                    {item.roadmapNode && (
                      <span className="text-muted-foreground truncate text-sm">
                        {item.roadmapNode.title}
                      </span>
                    )}
                    {manage && (
                      <div className="space-y-2">
                        <div className="flex flex-wrap justify-between gap-1 text-xs">
                          <span>
                            {t.submissions} · {item.submittedCount}/
                            {item.assigneeCount}
                          </span>
                          <span>
                            {t.pending} · {item.pendingReviewCount}
                          </span>
                        </div>
                        <progress
                          aria-label={t.submissions}
                          className="accent-brand block h-1.5 w-full overflow-hidden rounded-full"
                          value={item.submittedCount}
                          max={item.assigneeCount || 1}
                        />
                      </div>
                    )}
                    <Due item={item} />
                  </Link>
                ))}
              </div>
            )}
            <Pagination
              page={page}
              totalPages={Math.max(
                page,
                Math.ceil(list.data.totalCount / list.data.pageSize)
              )}
              onPageChange={(p) => show(manage ? "managed" : state, p)}
            />
          </>
        )
      )}
      {create && departments.data && (
        <AssignmentEditor
          departments={departments.data}
          onClose={() => setCreate(false)}
        />
      )}
    </div>
  );
}
