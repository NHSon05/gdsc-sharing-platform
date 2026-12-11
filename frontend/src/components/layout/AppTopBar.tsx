"use client";

import { useState, type FormEvent } from "react";
import { Dialog } from "@base-ui/react/dialog";
import { Popover } from "@base-ui/react/popover";
import { ChevronDown, LogOut, Menu, Search, UserRound, X } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import logo from "@/assets/images/logo.svg";
import { LanguageToggle } from "@/components/LanguageToggle";
import { ThemeToggle } from "@/components/ThemeToggle";
import { Button } from "@/components/ui/button";
import { TextField } from "@/components/ui/input";
import { UserAvatar } from "@/components/ui/user-avatar";
import { useLogoutMutation } from "@/features/auth/hooks/use-logout-mutation";
import type { CurrentUserDto } from "@/features/auth/types/auth.types";
import { NotificationBell } from "@/features/social";
import { AppSidebar } from "./AppSidebar";

const iconButton =
  "grid size-10 shrink-0 cursor-pointer place-items-center rounded-xl text-muted-foreground hover:bg-accent hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring";

function MobileNavigation({ user }: { user: CurrentUserDto }) {
  const [open, setOpen] = useState(false);

  return (
    <Dialog.Root open={open} onOpenChange={setOpen}>
      <Dialog.Trigger
        aria-label="Open navigation"
        className={iconButton + " -ml-2 lg:hidden"}
      >
        <Menu aria-hidden="true" className="size-5" />
      </Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Backdrop className="fixed inset-0 z-40 bg-neutral-950/40 data-ending-style:opacity-0 data-starting-style:opacity-0 motion-safe:transition-opacity" />
        <Dialog.Popup className="border-border bg-background fixed inset-y-0 left-0 z-50 w-[min(20rem,90vw)] overflow-y-auto border-r p-4 shadow-xl data-ending-style:-translate-x-full data-starting-style:-translate-x-full motion-safe:transition-transform">
          <div className="mb-4 flex items-center justify-between">
            <Dialog.Title className="text-sm font-bold">
              Navigation
            </Dialog.Title>
            <Dialog.Close aria-label="Close navigation" className={iconButton}>
              <X aria-hidden="true" className="size-4.5" />
            </Dialog.Close>
          </div>
          <AppSidebar user={user} onNavigate={() => setOpen(false)} />
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

function AccountMenu({ user }: { user: CurrentUserDto }) {
  const [open, setOpen] = useState(false);
  const logout = useLogoutMutation();
  const item =
    "flex min-h-10 w-full items-center gap-3 rounded-lg px-3 text-left text-sm font-semibold hover:bg-accent focus-visible:outline-2 focus-visible:outline-ring";

  return (
    <Popover.Root open={open} onOpenChange={setOpen}>
      <Popover.Trigger
        aria-label="Account"
        className="hover:bg-accent focus-visible:outline-ring flex h-10 cursor-pointer items-center gap-2 rounded-xl px-1.5 text-sm font-semibold focus-visible:outline-2 sm:px-2"
      >
        <UserAvatar
          name={user.displayName}
          avatarUrl={user.avatarUrl}
          isAdmin={user.roles.includes("Admin")}
          size="sm"
        />
        <span className="hidden max-w-24 truncate md:block lg:max-w-36">
          {user.displayName}
        </span>
        <ChevronDown
          aria-hidden="true"
          className="text-muted-foreground size-4 shrink-0"
        />
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Positioner
          side="bottom"
          align="end"
          sideOffset={10}
          className="z-50"
        >
          <Popover.Popup className="border-border bg-popover text-popover-foreground w-[min(15rem,calc(100vw-2rem))] rounded-2xl border p-2 shadow-lg">
            <Popover.Title className="truncate px-3 py-2 text-sm font-bold">
              {user.displayName}
            </Popover.Title>
            <Link
              href="/profile"
              onNavigate={() => setOpen(false)}
              className={item}
            >
              <UserRound aria-hidden="true" className="size-4" />
              Profile
            </Link>
            <button
              type="button"
              onClick={() =>
                logout.mutate(undefined, { onSuccess: () => setOpen(false) })
              }
              disabled={logout.isPending}
              className={
                item +
                " text-destructive cursor-pointer disabled:cursor-wait disabled:opacity-60"
              }
            >
              <LogOut aria-hidden="true" className="size-4" />
              {logout.isPending ? "Signing out…" : "Sign out"}
            </button>
            {logout.isError && (
              <p role="alert" className="text-destructive px-3 py-1 text-xs">
                Unable to sign out. Try again.
              </p>
            )}
          </Popover.Popup>
        </Popover.Positioner>
      </Popover.Portal>
    </Popover.Root>
  );
}

export function AppTopBar({ user }: { user: CurrentUserDto }) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const search =
    pathname === "/sharing" ? (searchParams.get("search") ?? "") : "";

  function handleSearch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const value = new FormData(event.currentTarget).get("search");
    const query = typeof value === "string" ? value.trim() : "";
    router.push(
      query ? `/sharing?${new URLSearchParams({ search: query })}` : "/sharing"
    );
  }

  return (
    <header className="border-border/85 bg-card sticky top-0 z-30 border-b">
      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-2 px-4 py-2.5 sm:px-6 md:grid-cols-[auto_minmax(0,1fr)_auto_auto] lg:px-8">
        <div className="col-start-1 row-start-1 flex min-w-0 items-center gap-1 sm:gap-2 lg:min-w-49 xl:min-w-56">
          <MobileNavigation user={user} />
          <Link
            href="/"
            className="focus-visible:outline-ring flex min-w-0 items-center gap-2.5 rounded-lg focus-visible:outline-2"
            aria-label="GDSC Sharing home"
          >
            <Image src={logo} alt="" width={28} height={19} priority />
            <span className="truncate text-sm font-extrabold tracking-tight sm:text-base">
              GDSC Sharing
            </span>
          </Link>
        </div>

        <form
          role="search"
          aria-label="Search sharing posts"
          onSubmit={handleSearch}
          className="col-start-1 row-start-2 min-w-0 md:col-start-2 md:row-start-1 md:max-w-xl"
        >
          <TextField
            key={search}
            variant="search"
            name="search"
            aria-label="Search posts"
            defaultValue={search}
            placeholder="Search posts…"
            startIcon={
              <Button
                type="submit"
                variant="ghost"
                size="icon-sm"
                aria-label="Submit post search"
                className="-ml-1 size-7"
              >
                <Search aria-hidden="true" />
              </Button>
            }
          />
        </form>

        <div
          role="group"
          aria-label="Appearance and language"
          className="col-start-2 row-start-2 flex items-center justify-end gap-2 md:col-start-3 md:row-start-1"
        >
          <ThemeToggle />
          <LanguageToggle />
        </div>

        <div className="col-start-2 row-start-1 flex items-center justify-end gap-2 md:col-start-4">
          <NotificationBell />
          <AccountMenu user={user} />
        </div>
      </div>
    </header>
  );
}
