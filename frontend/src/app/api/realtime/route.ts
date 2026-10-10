import { proxyRealtime } from "@/core/realtime/proxy.server";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export { proxyRealtime as GET, proxyRealtime as POST, proxyRealtime as DELETE };
