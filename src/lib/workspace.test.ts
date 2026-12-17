import { describe, expect, it } from "vitest";
import { isUuid, pickWorkspaceId, workspaceCookieOptions } from "./workspace";

const cookieId = "2f3b6f4e-9c2e-4a42-8a3e-1a2b3c4d5e6f";
const headerId = "0e0e6f4e-9c2e-4a42-8a3e-1a2b3c4d5e6f";

describe("workspace identity helpers", () => {
  it("accepts UUIDs only", () => {
    expect(isUuid(cookieId)).toBe(true);
    expect(isUuid("not-a-uuid")).toBe(false);
    expect(isUuid(undefined)).toBe(false);
  });

  it("prefers a valid cookie and falls back to the upstream header", () => {
    expect(pickWorkspaceId(cookieId, headerId)).toBe(cookieId);
    expect(pickWorkspaceId(null, headerId)).toBe(headerId);
    expect(pickWorkspaceId("bad", headerId)).toBe(headerId);
    expect(pickWorkspaceId("bad", "also-bad")).toBeNull();
  });

  it("uses an HttpOnly, SameSite=Lax cookie with one-year lifetime", () => {
    expect(workspaceCookieOptions(true)).toMatchObject({
      httpOnly: true,
      sameSite: "lax",
      secure: true,
      path: "/",
      maxAge: 60 * 60 * 24 * 365,
    });
  });

  it("allows an insecure cookie only when explicitly requested", () => {
    expect(workspaceCookieOptions(false).secure).toBe(false);
  });
});
