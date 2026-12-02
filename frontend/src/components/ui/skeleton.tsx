import React from "react";
import { cn } from "@/lib/utils";

function Skeleton({
  className,
  ...props
}: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn(
        "rounded-md bg-neutral-200/80 motion-safe:animate-pulse dark:bg-zinc-800",
        className
      )}
      {...props}
    />
  );
}

export { Skeleton };
