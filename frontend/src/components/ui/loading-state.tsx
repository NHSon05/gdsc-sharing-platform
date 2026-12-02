import { Loader2 } from "lucide-react";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

export function LoadingState({
  label,
  className,
  iconClassName,
}: {
  label?: ReactNode;
  className?: string;
  iconClassName?: string;
}) {
  return (
    <div
      role="status"
      className={cn(
        "flex min-h-60 items-center justify-center gap-2 text-sm text-neutral-400",
        className
      )}
    >
      <Loader2
        aria-hidden="true"
        className={cn(
          "text-brand size-8 motion-safe:animate-spin",
          iconClassName
        )}
      />
      {label ?? <span className="sr-only">Loading…</span>}
    </div>
  );
}
