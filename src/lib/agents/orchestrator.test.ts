import { describe, expect, it } from "vitest";
import type { MessageView, RunEvent } from "@/lib/types";
import type { JsonTask, LlmMessage, LlmProvider, ModelCallOptions, StreamCallOptions } from "./gateway";
import { QaFailureError, runAgentPipeline, type PipelineHooks, type PipelineInput } from "./orchestrator";
import type { ProjectPlan } from "./schemas";

const plan = {
  title: "待办",
  summary: "一个待办应用",
  planSteps: [{ title: "实现列表", detail: "添加、完成、删除" }],
  acceptance: ["可以添加待办", "刷新后数据保留"],
  dataKeys: ["todos"],
};

const validHtml = `<!DOCTYPE html>
<html><head><title>Todo</title></head><body>
<script>
  window.atoms.storage.get("todos");
</script>
</body></html>`;

const brokenRulesHtml = `<!DOCTYPE html>
<html><head><title>Todo</title></head><body><p>missing storage</p></body></html>`;

class ScriptedProvider implements LlmProvider {
  readonly mode = "mock" as const;
  readonly jsonCalls: JsonTask[] = [];
  readonly streamMessages: LlmMessage[][] = [];
  streamCalls = 0;
  private readonly planResponses: unknown[];
  private readonly reviewResponses: unknown[];
  private readonly codeResponses: string[];
  private readonly finishReasons: (string | null)[];

  constructor(input: {
    plans?: unknown[];
    reviews?: unknown[];
    codes?: string[];
    finishReasons?: (string | null)[];
  }) {
    this.planResponses = [...(input.plans ?? [])];
    this.reviewResponses = [...(input.reviews ?? [])];
    this.codeResponses = [...(input.codes ?? [])];
    this.finishReasons = [...(input.finishReasons ?? [])];
  }

  async generateJson(
    task: JsonTask,
    messages: LlmMessage[],
    options: ModelCallOptions,
  ): Promise<unknown> {
    void messages;
    void options;
    this.jsonCalls.push(task);
    const response =
      task === "plan" ? this.planResponses.shift() : this.reviewResponses.shift();
    if (response === undefined) {
      throw new Error(`No scripted response for ${task}`);
    }
    return response;
  }

  async streamText(
    messages: LlmMessage[],
    options: StreamCallOptions,
  ): Promise<string> {
    this.streamCalls += 1;
    this.streamMessages.push(messages);
    const code = this.codeResponses.shift();
    if (code === undefined) throw new Error("No scripted code response");
    options.onDelta?.(code);
    options.onFinish?.({ finishReason: this.finishReasons.shift() ?? "stop" });
    return code;
  }
}

function createHarness(overrides: Partial<PipelineInput> & { provider: LlmProvider }) {
  const events: RunEvent[] = [];
  const planned: MessageView[] = [];
  const hooks: PipelineHooks = {
    emit: (event: RunEvent) => events.push(event),
    onPlan: async (inputPlan: ProjectPlan): Promise<MessageView> => {
      const message: MessageView = {
        id: `plan-${planned.length + 1}`,
        role: "assistant",
        agent: "bili",
        kind: "plan",
        content: inputPlan.summary,
        data: { plan: inputPlan },
        createdAt: "2026-01-01T00:00:00.000Z",
      };
      planned.push(message);
      return message;
    },
  };
  const base: PipelineInput = {
    userPrompt: "做一个待办应用",
    brief: null,
    currentVersion: null,
    semanticReview: true,
    signal: new AbortController().signal,
    limits: {
      maxHtmlChars: 250_000,
      maxOutputTokens: 8000,
      jsonTimeoutMs: 1000,
      buildTimeoutMs: 1000,
    },
    hooks,
    ...overrides,
  };
  return { input: base, events, planned };
}

describe("runAgentPipeline", () => {
  it("runs bili, william and neve, then emits a structured plan and a passing QA result", async () => {
    const provider = new ScriptedProvider({
      plans: [plan],
      codes: [validHtml],
      reviews: [{ verdict: "pass", issues: [], summary: "通过" }],
    });
    const { input, events, planned } = createHarness({ provider });

    const result = await runAgentPipeline(input);

    expect(result.plan.summary).toBe(plan.summary);
    expect(result.planMessage.id).toBe("plan-1");
    expect(result.html).toBe(validHtml);
    expect(result.qa.verdict).toBe("pass");
    expect(result.qa.semanticChecked).toBe(true);
    expect(result.qa.attempts).toBe(1);
    expect(result.qa.repaired).toBe(false);
    expect(provider.streamCalls).toBe(1);
    expect(provider.jsonCalls).toEqual(["plan", "review"]);
    expect(planned).toHaveLength(1);

    const types = events.map((event) => event.type);
    expect(types).toContain("plan");
    expect(types).toContain("message");
    expect(types).toContain("build.progress");
    expect(types).toContain("qa");
    expect(types.indexOf("plan")).toBeLessThan(types.indexOf("message"));
    expect(events.filter((event) => event.type === "step" && event.status === "running")).toHaveLength(3);
    expect(events.filter((event) => event.type === "step" && event.status === "done")).toHaveLength(3);
  });

  it("repairs a deterministic contract violation without spending a semantic review on the broken candidate", async () => {
    const provider = new ScriptedProvider({
      plans: [plan],
      codes: [brokenRulesHtml, validHtml],
      reviews: [{ verdict: "pass", issues: [] }],
    });
    const { input, events } = createHarness({ provider });

    const result = await runAgentPipeline(input);

    expect(result.qa.repaired).toBe(true);
    expect(result.qa.attempts).toBe(2);
    expect(result.html).toBe(validHtml);
    expect(provider.streamCalls).toBe(2);
    expect(provider.jsonCalls).toEqual(["plan", "review"]);
    const qaEvents = events.filter((event) => event.type === "qa");
    expect(qaEvents).toHaveLength(2);
    expect(qaEvents[0]?.type === "qa" && qaEvents[0].outcome.verdict).toBe("fix");
    expect(qaEvents[1]?.type === "qa" && qaEvents[1].outcome.verdict).toBe("pass");
  });

  it("marks an iteration repair as truncated and tells william to produce a compact, complete file", async () => {
    const truncatedHtml = `<!DOCTYPE html>
<html><head><title>Todo</title></head><body>
<script>window.atoms.storage.get("todos");</script>`;
    const provider = new ScriptedProvider({
      plans: [plan],
      codes: [truncatedHtml, validHtml],
      reviews: [{ verdict: "pass", issues: [] }],
      finishReasons: ["length", "stop"],
    });
    const { input } = createHarness({ provider });

    const result = await runAgentPipeline(input);

    expect(result.qa.repaired).toBe(true);
    expect(result.qa.attempts).toBe(2);
    expect(result.html).toBe(validHtml);
    expect(provider.streamCalls).toBe(2);
    const repairPrompt = provider.streamMessages[1]?.[1]?.content ?? "";
    expect(repairPrompt).toContain("output-token limit");
    expect(repairPrompt).toContain("COMPLETE");
  });

  it("records the truncation flag when the repaired output is still incomplete", async () => {
    const truncatedHtml = `<!DOCTYPE html>
<html><head><title>Todo</title></head><body>
<script>window.atoms.storage.get("todos");</script>`;
    const provider = new ScriptedProvider({
      plans: [plan],
      codes: [truncatedHtml, truncatedHtml],
      finishReasons: ["length", "length"],
    });
    const { input } = createHarness({ provider });

    let caught: unknown;
    try {
      await runAgentPipeline(input);
    } catch (error) {
      caught = error;
    }
    expect(caught).toBeInstanceOf(QaFailureError);
    expect(caught instanceof QaFailureError ? caught.truncated : false).toBe(true);
    expect(provider.streamCalls).toBe(2);
  });

  it("repairs a semantic finding once and requires a final pass", async () => {
    const provider = new ScriptedProvider({
      plans: [plan],
      codes: [validHtml, validHtml],
      reviews: [
        {
          verdict: "fix",
          issues: [{ severity: "blocking", title: "缺少删除功能", detail: "验收点要求可删除" }],
        },
        { verdict: "pass", issues: [], summary: "复验通过" },
      ],
    });
    const { input, events } = createHarness({ provider });

    const result = await runAgentPipeline(input);

    expect(result.qa.repaired).toBe(true);
    expect(result.qa.attempts).toBe(2);
    expect(result.qa.verdict).toBe("pass");
    expect(result.qa.issues).toEqual([]);
    expect(provider.streamCalls).toBe(2);
    expect(provider.jsonCalls).toEqual(["plan", "review", "review"]);
    expect(events.filter((event) => event.type === "qa")).toHaveLength(2);
  });

  it("fails the run when the repaired candidate still has blocking findings", async () => {
    const provider = new ScriptedProvider({
      plans: [plan],
      codes: [validHtml, validHtml],
      reviews: [
        { verdict: "fix", issues: [{ severity: "blocking", title: "问题一", detail: "缺功能" }] },
        { verdict: "fix", issues: [{ severity: "blocking", title: "问题二", detail: "仍有问题" }] },
      ],
    });
    const { input } = createHarness({ provider });

    let caught: unknown;
    try {
      await runAgentPipeline(input);
    } catch (error) {
      caught = error;
    }
    expect(caught).toBeInstanceOf(QaFailureError);
    expect(caught instanceof QaFailureError ? caught.qa.repaired : false).toBe(true);
    expect(provider.streamCalls).toBe(2);
  });

  it("retries once when the plan schema is invalid and then fails without building", async () => {
    const provider = new ScriptedProvider({
      plans: [{ summary: "missing everything else" }, { summary: "still bad" }],
      codes: [validHtml],
    });
    const { input } = createHarness({ provider });

    await expect(runAgentPipeline(input)).rejects.toThrow(/bili 的方案/);
    expect(provider.jsonCalls).toEqual(["plan", "plan"]);
    expect(provider.streamCalls).toBe(0);
  });

  it("uses a title fallback for a new project when bili omits it", async () => {
    const provider = new ScriptedProvider({
      plans: [{ ...plan, title: undefined }],
      codes: [validHtml],
      reviews: [{ verdict: "pass", issues: [] }],
    });
    const { input } = createHarness({ provider });

    const result = await runAgentPipeline(input);
    expect(result.plan.title).toBe("做一个待办应用");
  });

  it("can disable semantic QA while still enforcing deterministic rules", async () => {
    const provider = new ScriptedProvider({ plans: [plan], codes: [validHtml], reviews: [] });
    const { input } = createHarness({ provider, semanticReview: false });

    const result = await runAgentPipeline(input);
    expect(result.qa.verdict).toBe("pass");
    expect(result.qa.semanticChecked).toBe(false);
    expect(provider.jsonCalls).toEqual(["plan"]);
  });

  it("does not call the model when already cancelled", async () => {
    const provider = new ScriptedProvider({ plans: [plan], codes: [validHtml] });
    const controller = new AbortController();
    controller.abort();
    const { input } = createHarness({ provider, signal: controller.signal });

    await expect(runAgentPipeline(input)).rejects.toMatchObject({ code: "aborted" });
    expect(provider.jsonCalls).toEqual([]);
    expect(provider.streamCalls).toBe(0);
  });
});
