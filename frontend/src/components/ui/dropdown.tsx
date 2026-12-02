"use client";

import { Select } from "@base-ui/react/select";
import { Check, ChevronDown } from "lucide-react";

interface DropdownProps {
  label: string;
  value: string;
  options: readonly { value: string; label: string }[];
  onValueChange: (value: string) => void;
}

export function Dropdown({
  label,
  value,
  options,
  onValueChange,
}: DropdownProps) {
  return (
    <Select.Root<string>
      items={options}
      value={value}
      modal={false}
      onValueChange={(nextValue) => {
        if (nextValue !== null) onValueChange(nextValue);
      }}
    >
      <Select.Trigger
        aria-label={label}
        className="group border-input bg-card text-card-foreground data-popup-open:border-brand focus-visible:outline-brand flex h-10 w-full min-w-0 cursor-pointer items-center justify-between gap-2 rounded-xl border px-3 text-left text-sm font-medium shadow-2xs focus-visible:outline-2 focus-visible:outline-offset-2 motion-safe:transition-colors"
      >
        <Select.Value className="min-w-0 truncate" />
        <Select.Icon className="text-muted-foreground shrink-0 group-data-popup-open:rotate-180 motion-safe:transition-transform">
          <ChevronDown aria-hidden="true" className="size-4" />
        </Select.Icon>
      </Select.Trigger>

      <Select.Portal>
        <Select.Positioner
          align="start"
          sideOffset={6}
          alignItemWithTrigger={false}
          className="z-50"
        >
          <Select.Popup className="border-border bg-popover text-popover-foreground w-[min(max(var(--anchor-width),12rem),var(--available-width))] origin-(--transform-origin) rounded-2xl border p-1 shadow-lg outline-none motion-safe:transition-[opacity,scale] motion-safe:data-ending-style:scale-95 motion-safe:data-ending-style:opacity-0 motion-safe:data-starting-style:scale-95 motion-safe:data-starting-style:opacity-0">
            <Select.List className="max-h-[min(20rem,calc(var(--available-height)-0.625rem))] space-y-0.5 overflow-y-auto overscroll-contain">
              {options.map((option) => (
                <Select.Item
                  key={option.value}
                  value={option.value}
                  className="data-highlighted:bg-accent data-highlighted:text-accent-foreground data-selected:bg-brand-muted data-selected:data-highlighted:outline-brand/45 relative flex min-h-9 cursor-pointer items-center rounded-lg py-2 pr-8 pl-2.5 text-sm outline-none data-selected:font-semibold data-selected:text-blue-700 data-selected:data-highlighted:outline-2 data-selected:data-highlighted:-outline-offset-2 dark:data-selected:text-blue-300"
                >
                  <Select.ItemText className="min-w-0 wrap-anywhere">
                    {option.label}
                  </Select.ItemText>
                  <Select.ItemIndicator className="absolute top-1/2 right-2 -translate-y-1/2">
                    <Check aria-hidden="true" className="size-4" />
                  </Select.ItemIndicator>
                </Select.Item>
              ))}
            </Select.List>
          </Select.Popup>
        </Select.Positioner>
      </Select.Portal>
    </Select.Root>
  );
}
