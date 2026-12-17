import { describe, expect, it } from "vitest";
import { validateHtmlCandidate } from "@/lib/html";
import { MOCK_APP_HTML } from "./mock-app";
import { createMockProvider } from "./mock";
import { projectPlanSchema, qaReviewSchema } from "./schemas";

describe("mock provider", () => {
  it("returns a plan that satisfies the plan schema and declares its data keys", async () => {
    const provider = createMockProvider();
    const raw = await provider.generateJson("plan", [], {
      timeoutMs: 1000,
      maxOutputTokens: 1000,
    });
    const plan = projectPlanSchema.parse(raw);
    expect(plan.title).toBeTruthy();
    expect(plan.dataKeys).toContain("todos");
    expect(plan.acceptance.length).toBeGreaterThanOrEqual(2);
  });

  it("returns a passing QA review", async () => {
    const provider = createMockProvider();
    const raw = await provider.generateJson("review", [], {
      timeoutMs: 1000,
      maxOutputTokens: 1000,
    });
    const review = qaReviewSchema.parse(raw);
    expect(review.verdict).toBe("pass");
  });

  it("streams a self-contained app that satisfies the generation contract", async () => {
    const provider = createMockProvider();
    const chunks: string[] = [];
    const text = await provider.streamText([], {
      timeoutMs: 5000,
      maxOutputTokens: 8000,
      onDelta: (delta) => chunks.push(delta),
    });
    expect(text).toBe(MOCK_APP_HTML);
    expect(chunks.join("")).toBe(MOCK_APP_HTML);
    expect(validateHtmlCandidate(text, { maxChars: 250_000, dataKeys: ["todos"] })).toEqual([]);
  });

  it("honours an aborted signal while streaming", async () => {
    const provider = createMockProvider();
    const controller = new AbortController();
    controller.abort();
    await expect(
      provider.streamText([], {
        timeoutMs: 5000,
        maxOutputTokens: 8000,
        signal: controller.signal,
      }),
    ).rejects.toMatchObject({ code: "aborted" });
  });
});
