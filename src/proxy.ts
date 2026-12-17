import { NextResponse, type NextRequest } from "next/server";
import {
  WORKSPACE_COOKIE,
  WORKSPACE_HEADER,
  isUuid,
  newWorkspaceId,
  pickWorkspaceId,
  workspaceCookieOptions,
} from "@/lib/workspace";

/**
 * Issues an opaque anonymous workspace ID and forwards it upstream so the very
 * first server render can already use it. The value is only an identity; data
 * lives in PostgreSQL and is always scoped by these IDs server-side.
 */
export function proxy(request: NextRequest) {
  const cookieValue = request.cookies.get(WORKSPACE_COOKIE)?.value;
  const workspaceId = pickWorkspaceId(cookieValue, null) ?? newWorkspaceId();

  const requestHeaders = new Headers(request.headers);
  // Always overwrite the internal header; a client-supplied value must never win.
  requestHeaders.set(WORKSPACE_HEADER, workspaceId);

  const response = NextResponse.next({ request: { headers: requestHeaders } });

  if (!isUuid(cookieValue)) {
    const forwardedProto = request.headers.get("x-forwarded-proto");
    const isHttps =
      forwardedProto === "https" || request.nextUrl.protocol === "https:";
    response.cookies.set({
      name: WORKSPACE_COOKIE,
      value: workspaceId,
      ...workspaceCookieOptions(process.env.NODE_ENV === "production" && isHttps),
    });
  }

  return response;
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|robots.txt|sitemap.xml).*)"],
};
