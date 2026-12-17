export const WORKSPACE_COOKIE = "atoms_ws";
export const WORKSPACE_HEADER = "x-atoms-workspace-id";
export const WORKSPACE_COOKIE_MAX_AGE = 60 * 60 * 24 * 365;

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export function isUuid(value: unknown): value is string {
  return typeof value === "string" && UUID_RE.test(value);
}

export function pickWorkspaceId(
  cookieValue: string | null | undefined,
  headerValue: string | null | undefined,
): string | null {
  if (isUuid(cookieValue)) return cookieValue;
  if (isUuid(headerValue)) return headerValue;
  return null;
}

export function newWorkspaceId(): string {
  return crypto.randomUUID();
}

export function workspaceCookieOptions(secure: boolean) {
  return {
    httpOnly: true,
    sameSite: "lax" as const,
    secure,
    path: "/",
    maxAge: WORKSPACE_COOKIE_MAX_AGE,
  };
}
