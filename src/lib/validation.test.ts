import { describe, expect, it } from "vitest";
import { createProjectSchema, createPromptSchema, isSlug } from "./validation";

describe("prompt validation", () => {
  const schema = createPromptSchema(20);

  it("trims and accepts a valid prompt", () => {
    expect(schema.parse({ prompt: "  做一个待办应用  " }).prompt).toBe("做一个待办应用");
  });

  it("rejects empty prompts", () => {
    expect(() => schema.parse({ prompt: "   " })).toThrow(/请输入/);
    expect(() => schema.parse({ prompt: 42 })).toThrow();
  });

  it("rejects prompts over the configured limit", () => {
    expect(() => schema.parse({ prompt: "a".repeat(21) })).toThrow(/20/);
  });
});

describe("project stack validation", () => {
  const schema = createProjectSchema(20);

  it("leaves the stack unset when omitted so the API can infer it", () => {
    expect(schema.parse({ prompt: "做一个待办" }).stack).toBeUndefined();
  });

  it("accepts Vue and rejects unsupported stacks", () => {
    expect(schema.parse({ prompt: "做一个待办", stack: "vue" }).stack).toBe("vue");
    expect(() => schema.parse({ prompt: "做一个待办", stack: "svelte" })).toThrow();
  });
});

describe("isSlug", () => {
  it("accepts generated URL-safe slugs and rejects short or unsafe ones", () => {
    expect(isSlug("k4N28jwwQKwwOJBb")).toBe(true);
    expect(isSlug("short")).toBe(false);
    expect(isSlug("has space")).toBe(false);
    expect(isSlug("../../etc/passwd")).toBe(false);
    expect(isSlug(123)).toBe(false);
  });
});
