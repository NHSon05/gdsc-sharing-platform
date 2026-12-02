"use client";

import { Skeleton } from "@/components/ui/skeleton";

export function LearningSkeleton() {
  return (
    <div aria-hidden="true" className="space-y-3">
      {Array.from({ length: 8 }).map((_, i) => (
        <div
          key={i}
          className="border-border @container/question rounded-2xl border bg-white dark:bg-[#0C0C0E]"
        >
          <div className="flex flex-col gap-3 p-4 @xl/question:flex-row @xl/question:items-center @xl/question:justify-between @xl/question:gap-6 @xl/question:px-6 @xl/question:py-4.5">
            <div className="flex min-w-0 flex-1 items-center gap-3">
              <Skeleton className="h-4 w-6 shrink-0" />
              <Skeleton className="h-4 w-full max-w-96" />
            </div>
            <div className="flex shrink-0 items-center gap-1.5 self-end @xl/question:self-center">
              <Skeleton className="h-5 w-16" />
              <Skeleton className="size-7 rounded-lg" />
              <Skeleton className="size-7 rounded-lg" />
              <Skeleton className="size-7 rounded-lg" />
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}
