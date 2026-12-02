import type { ReactNode } from "react";
import { cookies } from "next/headers";
import { LandingPageView } from "@/components/home/LandingPageView";
import { MainLayoutContent } from "@/components/layout/MainLayoutContent";
import { PageEntrance } from "@/components/layout/PageEntrance";
import { AUTH_COOKIE_NAMES } from "@/core/session/session.cookies";
import { getCurrentUserServerSide } from "@/features/auth/api/auth.server";

export default async function MainLayout({
  children,
}: {
  children: ReactNode;
}) {
  const cookieStore = await cookies();
  const hasSessionCookie =
    cookieStore.has(AUTH_COOKIE_NAMES.ACCESS_TOKEN) ||
    cookieStore.has(AUTH_COOKIE_NAMES.REFRESH_TOKEN);
  const user = hasSessionCookie ? await getCurrentUserServerSide() : null;
  const publicHome = hasSessionCookie ? null : (
    <PageEntrance>
      <LandingPageView />
    </PageEntrance>
  );

  return (
    <MainLayoutContent user={user} publicHome={publicHome}>
      {children}
    </MainLayoutContent>
  );
}
