import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

export function EmptyState({
  title,
  description,
  icon,
  action,
  variant = "inline",
  className,
}: {
  title: string;
  description?: string;
  icon?: ReactNode;
  action?: ReactNode;
  variant?: "inline" | "panel";
  className?: string;
}) {
  return (
    <div
      className={cn(
        "flex flex-col items-center gap-2 text-center",
        variant === "panel" &&
          "min-h-72 justify-center rounded-3xl border border-dashed border-neutral-200 bg-white p-8 dark:border-zinc-800 dark:bg-[#0C0C0E]",
        className
      )}
    >
      {icon && (
        <span
          aria-hidden="true"
          className="mb-1 grid size-14 place-items-center rounded-2xl bg-neutral-100 text-neutral-500 dark:bg-zinc-800 dark:text-zinc-400"
        >
          {icon}
        </span>
      )}
      <p className="text-md text-foreground font-semibold">{title}</p>
      {description && (
        <p className="text-muted-foreground max-w-sm text-sm">{description}</p>
      )}
      {action && <div className="mt-1">{action}</div>}
    </div>
  );
}
