"use client";

import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

interface Segment<Value extends string> {
  value: Value;
  label: string;
  icon?: ReactNode;
  text?: string;
}

export function SegmentedControl<Value extends string>({
  label,
  value,
  onValueChange,
  options,
  className,
}: {
  label: string;
  value: Value;
  onValueChange: (value: Value) => void;
  options: readonly Segment<Value>[];
  className?: string;
}) {
  return (
    <div
      role="group"
      aria-label={label}
      className={cn(
        "inline-flex min-w-0 items-center gap-0.5 rounded-full border border-neutral-200/90 bg-white/80 p-0.5 shadow-2xs backdrop-blur-md dark:border-zinc-800 dark:bg-zinc-900/80",
        className
      )}
    >
      {options.map(({ value: option, label: optionLabel, text, icon }) => (
        <button
          key={option}
          type="button"
          aria-label={optionLabel}
          aria-pressed={option === value}
          title={text ? undefined : optionLabel}
          onClick={() => onValueChange(option)}
          className={cn(
            "focus-visible:outline-ring relative inline-flex min-h-9 min-w-9 flex-auto cursor-pointer items-center justify-center gap-1.5 rounded-full px-2.5 text-xs font-semibold focus-visible:z-10 focus-visible:outline-2 disabled:cursor-not-allowed disabled:opacity-60 motion-safe:transition-colors sm:text-sm",
            option === value
              ? "bg-brand text-brand-foreground shadow-[0_2px_8px_var(--brand-glow)]"
              : "text-neutral-500 hover:text-neutral-900 dark:text-zinc-400 dark:hover:text-white"
          )}
        >
          {icon && (
            <span aria-hidden="true" className="shrink-0">
              {icon}
            </span>
          )}
          {text && <span className="whitespace-nowrap">{text}</span>}
        </button>
      ))}
    </div>
  );
}
