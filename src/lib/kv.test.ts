import { describe, expect, it } from "vitest";
import {
  publicNamespace,
  previewNamespace,
  serializeKvValue,
  validateKvKey,
} from "./kv";

describe("KV key validation", () => {
  it("accepts normal keys", () => {
    expect(validateKvKey("todos")).toEqual({ ok: true, key: "todos" });
    expect(validateKvKey("filters-v2")).toEqual({ ok: true, key: "filters-v2" });
  });

  it("rejects empty, overlong, padded and control-character keys", () => {
    expect(validateKvKey("").ok).toBe(false);
    expect(validateKvKey("a".repeat(101)).ok).toBe(false);
    expect(validateKvKey(" padded ").ok).toBe(false);
    expect(validateKvKey("bad\nkey").ok).toBe(false);
    expect(validateKvKey(42).ok).toBe(false);
  });
});

describe("serializeKvValue", () => {
  it("accepts JSON-compatible values and returns a normalized copy", () => {
    const result = serializeKvValue({ todos: [{ text: "写代码", done: false }], count: 1 });
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.value).toEqual({ todos: [{ text: "写代码", done: false }], count: 1 });
      expect(result.bytes).toBeGreaterThan(0);
    }
  });

  it("accepts null and primitives", () => {
    expect(serializeKvValue(null).ok).toBe(true);
    expect(serializeKvValue("hello").ok).toBe(true);
    expect(serializeKvValue(42).ok).toBe(true);
    expect(serializeKvValue(true).ok).toBe(true);
  });

  it("rejects non-JSON values", () => {
    expect(serializeKvValue(undefined).ok).toBe(false);
    expect(serializeKvValue(Number.NaN).ok).toBe(false);
    expect(serializeKvValue(Number.POSITIVE_INFINITY).ok).toBe(false);
    expect(serializeKvValue(BigInt(10)).ok).toBe(false);
    expect(serializeKvValue(() => 1).ok).toBe(false);
    expect(serializeKvValue(new Date()).ok).toBe(false);
  });

  it("rejects circular structures", () => {
    const value: Record<string, unknown> = {};
    value.self = value;
    expect(serializeKvValue(value).ok).toBe(false);
  });

  it("enforces the 64KB serialized size limit", () => {
    expect(serializeKvValue({ text: "a".repeat(70_000) }).ok).toBe(false);
    expect(serializeKvValue({ text: "a".repeat(60_000) }).ok).toBe(true);
  });
});

describe("namespaces", () => {
  it("separates preview data from published visitor data", () => {
    expect(previewNamespace("project-1")).toBe("preview:project-1");
    expect(publicNamespace("slug-1", "visitor-1")).toBe("public:slug-1:visitor-1");
    expect(previewNamespace("project-1")).not.toBe(publicNamespace("slug-1", "visitor-1"));
  });
});
