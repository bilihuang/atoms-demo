import { describe, expect, it } from "vitest";
import { compileProject } from "./project-compiler";
import { mergeProjectFiles, parseGeneratedFiles, prepareGeneratedFiles } from "./project-files";
import { MOCK_PROJECT_SOURCE } from "./mock-app";
import { VUE_MOCK_PROJECT_SOURCE } from "./vue-mock-app";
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

  it("streams a multi-file React project that passes validation and compiles", async () => {
    const provider = createMockProvider();
    const chunks: string[] = [];
    const text = await provider.streamText([], {
      timeoutMs: 5000,
      maxOutputTokens: 8000,
      onDelta: (delta) => chunks.push(delta),
    });
    expect(text).toBe(MOCK_PROJECT_SOURCE);
    expect(chunks.join("")).toBe(MOCK_PROJECT_SOURCE);

    const parsed = parseGeneratedFiles(text);
    expect(parsed.issues).toEqual([]);
    const prepared = prepareGeneratedFiles(parsed.files, {
      maxChars: 200_000,
      dataKeys: ["todos"],
    });
    expect(prepared.issues).toEqual([]);
    expect(prepared.files["src/App.tsx"]).toBeDefined();
    expect(prepared.files["src/components/TodoRow.tsx"]).toBeDefined();

    const compiled = await compileProject({
      files: mergeProjectFiles(prepared.files),
      title: "Daylist",
    });
    expect(compiled.ok).toBe(true);
    if (compiled.ok) {
      expect(compiled.preview.html).toContain('<div id="root"></div>');
      expect(compiled.preview.html).toContain("window.atoms.storage");
    }
  });

  it("streams a multi-file Vue project that passes validation and compiles", async () => {
    const provider = createMockProvider("vue");
    const text = await provider.streamText([], {
      timeoutMs: 5000,
      maxOutputTokens: 8000,
    });
    expect(text).toBe(VUE_MOCK_PROJECT_SOURCE);
    expect(text).toContain("src/App.vue");

    const parsed = parseGeneratedFiles(text);
    expect(parsed.issues).toEqual([]);
    const prepared = prepareGeneratedFiles(
      parsed.files,
      { maxChars: 200_000, dataKeys: ["todos"] },
      "vue",
    );
    expect(prepared.issues).toEqual([]);
    expect(prepared.files["src/App.vue"]).toBeDefined();
    expect(prepared.files["src/components/TodoRow.vue"]).toBeDefined();

    const compiled = await compileProject({
      files: mergeProjectFiles(prepared.files, "vue"),
      title: "Daylist Vue",
      stack: "vue",
    });
    expect(compiled.ok).toBe(true);
    if (compiled.ok) {
      expect(compiled.preview.html).toContain('<div id="app"></div>');
      expect(compiled.preview.html).toContain("window.atoms.storage");
      expect(compiled.preview.html).toContain("Daylist");
    }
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
