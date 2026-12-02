export function notificationRoute(route: string | null): string | null {
  if (
    !route ||
    !route.startsWith("/") ||
    route.startsWith("//") ||
    /[\\\x00-\x20]/.test(route)
  )
    return null;
  try {
    const url = new URL(route, "https://app.invalid");
    if (
      url.origin !== "https://app.invalid" ||
      !(
        url.pathname.startsWith("/sharing/") ||
        url.pathname === "/schedule" ||
        url.pathname === "/admin"
      )
    )
      return null;
    return url.pathname + url.search + url.hash;
  } catch {
    return null;
  }
}
