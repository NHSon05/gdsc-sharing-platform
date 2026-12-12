import type { ComponentType } from "react";
import type { TranslationKey } from "@/core/i18n/i18n.context";
import {
  BookOpen,
  Bookmark,
  ClipboardCheck,
  CalendarDays,
  GraduationCap,
  House,
  Map,
  ShieldCheck,
  Users,
} from "lucide-react";

interface SidebarNavItemConfig {
  titleKey: TranslationKey;
  href: string;
  icon: ComponentType<{ className?: string; "aria-hidden"?: boolean }>;
}

export const MAIN_NAV_ITEMS: SidebarNavItemConfig[] = [
  { titleKey: "sidebar.home", href: "/", icon: House },
  { titleKey: "sharing.title", href: "/sharing", icon: BookOpen },
  { titleKey: "sidebar.roadmaps", href: "/roadmaps", icon: Map },
  { titleKey: "sidebar.learning", href: "/learning", icon: GraduationCap },
  { titleKey: "sidebar.assignments", href: "/assignments-preview", icon: ClipboardCheck },
  { titleKey: "sidebar.schedule", href: "/schedule", icon: CalendarDays },
  { titleKey: "sidebar.memberDirectory", href: "/members", icon: Users },
  { titleKey: "sharing.saved", href: "/sharing/saved", icon: Bookmark },
];

export const ADMIN_NAV_ITEM: SidebarNavItemConfig = {
  titleKey: "sidebar.adminPortal",
  href: "/admin",
  icon: ShieldCheck,
};
