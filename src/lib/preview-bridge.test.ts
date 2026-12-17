import { describe, expect, it } from "vitest";
import { parseRuntimeMessage, storageFailure, storageSuccess } from "./preview-bridge";

describe("parseRuntimeMessage", () => {
  it("accepts runtime console and storage requests", () => {
    expect(
      parseRuntimeMessage({
        source: "atoms-runtime",
        type: "console",
        level: "error",
        message: "boom",
      }),
    ).toEqual({ source: "atoms-runtime", type: "console", level: "error", message: "boom" });

    const request = parseRuntimeMessage({
      source: "atoms-runtime",
      type: "storage:request",
      id: "r1",
      op: "set",
      key: "todos",
      value: [1, 2],
    });
    expect(request?.type).toBe("storage:request");
  });

  it("rejects foreign sources, unknown types and invalid payloads", () => {
    expect(parseRuntimeMessage({ source: "atoms-host", type: "ready" })).toBeNull();
    expect(parseRuntimeMessage({ source: "atoms-runtime", type: "unknown" })).toBeNull();
    expect(
      parseRuntimeMessage({ source: "atoms-runtime", type: "console", level: "info", message: "x" }),
    ).toBeNull();
    expect(
      parseRuntimeMessage({ source: "atoms-runtime", type: "storage:request", id: "", op: "get" }),
    ).toBeNull();
  });
});

describe("storage responses", () => {
  it("builds success and failure frames with the host source", () => {
    expect(storageSuccess("r1", null)).toEqual({
      source: "atoms-host",
      type: "storage:response",
      id: "r1",
      ok: true,
      result: null,
    });
    expect(storageFailure("r2", "missing")).toMatchObject({
      source: "atoms-host",
      type: "storage:response",
      id: "r2",
      ok: false,
      error: "missing",
    });
  });
});
