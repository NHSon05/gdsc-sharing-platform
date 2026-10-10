import "server-only";
import { NextRequest, NextResponse } from "next/server";
import { backendOrigin, noStore, trustedMutation } from "@/core/session/bff.server";
import { AUTH_COOKIE_NAMES } from "@/core/session/session.cookies";

// SignalR HTTP transports keep tokens in HttpOnly cookies. Never proxy arbitrary paths/credentials.
export async function proxyRealtime(request: NextRequest) {
  const path = request.nextUrl.pathname;
  const negotiate = path === "/api/realtime/negotiate";
  if (path !== "/api/realtime" && !negotiate) return noStore(new NextResponse(null, { status: 404 }));
  if ((negotiate && request.method !== "POST") || !["GET", "POST", "DELETE"].includes(request.method))
    return noStore(new NextResponse(null, { status: 405 }));
  if (request.method !== "GET" && !trustedMutation(request)) return noStore(new NextResponse(null, { status: 403 }));
  if (request.headers.get("sec-fetch-site") === "cross-site") return noStore(new NextResponse(null, { status: 403 }));
  const token = request.cookies.get(AUTH_COOKIE_NAMES.ACCESS_TOKEN)?.value;
  if (!token) return noStore(new NextResponse(null, { status: 401 }));
  const target = new URL("/hubs/notifications" + (negotiate ? "/negotiate" : ""), backendOrigin());
  for (const [key, value] of request.nextUrl.searchParams) {
    if (!["id", "negotiateVersion", "_"].includes(key) || value.length > 512)
      return noStore(new NextResponse(null, { status: 400 }));
    target.searchParams.set(key, value);
  }
  const headers = new Headers({ Authorization: `Bearer ${token}` });
  for (const key of ["accept", "content-type"]) {
    const value = request.headers.get(key);
    if (value) headers.set(key, value);
  }
  const body = request.method === "POST" ? await request.arrayBuffer() : undefined;
  if (body && body.byteLength > 16384) return noStore(new NextResponse(null, { status: 413 }));
  const streaming = request.method === "GET" && request.headers.get("accept")?.includes("text/event-stream");
  try {
    const response = await fetch(target, {
      method: request.method, headers, body, cache: "no-store", redirect: "manual",
      // SSE follows downstream cancellation; bounded long polls must outlive the backend's 90s poll.
      signal: streaming ? request.signal : AbortSignal.any([request.signal, AbortSignal.timeout(110000)]),
    });
    if (response.status >= 300 && response.status < 400) throw new Error("Unexpected redirect");
    const outgoing = new Headers({ "Cache-Control": "no-store, no-transform", "X-Accel-Buffering": "no", "Referrer-Policy": "no-referrer" });
    const contentType = response.headers.get("content-type");
    if (contentType) outgoing.set("Content-Type", contentType);
    return new NextResponse(response.body, { status: response.status, headers: outgoing });
  } catch {
    return noStore(NextResponse.json({ title: "Realtime service unavailable" }, { status: 502 }));
  }
}
