"use client";

import { useSyncExternalStore } from "react";
import { Moon, Sun } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  isDarkTheme,
  subscribeToTheme,
  toggleColorTheme,
} from "@/core/theme/theme";

const isServerDark = () => false;

export function ThemeToggle() {
  const dark = useSyncExternalStore(
    subscribeToTheme,
    isDarkTheme,
    isServerDark
  );

  return (
    <Button
      type="button"
      size="icon"
      variant="subtle"
      className="border border-neutral-200/80 shadow-xs dark:border-zinc-800"
      onClick={toggleColorTheme}
      aria-label="Toggle theme"
      aria-pressed={dark}
    >
      <Sun aria-hidden="true" className="size-4.5 dark:hidden" />
      <Moon aria-hidden="true" className="hidden size-4.5 dark:block" />
    </Button>
  );
}
