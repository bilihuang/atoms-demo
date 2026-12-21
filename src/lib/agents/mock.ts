import type { ProjectPlan, QaReview } from "./schemas";
import type { JsonTask, LlmMessage, LlmProvider, ModelCallOptions, StreamCallOptions } from "./gateway";
import { LlmError } from "./gateway";
import type { StackId } from "@/lib/types";
import { MOCK_PROJECT_SOURCE } from "./mock-app";
import { VUE_MOCK_PROJECT_SOURCE } from "./vue-mock-app";

const MOCK_PLAN: ProjectPlan = {
  title: "Daylist · 今日待办",
  summary: "本地 mock 引擎生成的演示应用：一个安静、可持久化的待办清单，支持添加、完成、删除与筛选。",
  planSteps: [
    { title: "搭建待办界面", detail: "暖色纸张风格的单页布局，适配手机与桌面。" },
    { title: "接入持久化数据", detail: "使用 window.atoms.storage 保存待办，首次打开时写入示例数据。" },
    { title: "补齐交互与状态", detail: "支持添加、完成、删除、筛选，以及加载、空状态和错误提示。" },
  ],
  acceptance: [
    "可以添加、完成和删除待办事项",
    "刷新预览后待办数据仍然保留",
    "可以按全部、进行中、已完成筛选待办",
    "在 390px 和桌面宽度下都可以完成主要操作",
  ],
  dataKeys: ["todos"],
};

const MOCK_REVIEW: QaReview = {
  verdict: "pass",
  issues: [],
  summary: "Mock QA 检查通过。",
};

function wait(ms: number, signal?: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) {
      reject(new LlmError("生成已取消", { code: "aborted", retryable: false }));
      return;
    }
    const timer = setTimeout(resolve, ms);
    const onAbort = () => {
      clearTimeout(timer);
      reject(new LlmError("生成已取消", { code: "aborted", retryable: false }));
    };
    signal?.addEventListener("abort", onAbort, { once: true });
    setTimeout(() => signal?.removeEventListener("abort", onAbort), ms + 1);
  });
}

function mockJson(task: JsonTask, _messages: LlmMessage[], _options: ModelCallOptions): Promise<unknown> {
  void _messages;
  void _options;
  return Promise.resolve(task === "plan" ? MOCK_PLAN : MOCK_REVIEW);
}

async function mockStream(
  source: string,
  _messages: LlmMessage[],
  options: StreamCallOptions,
): Promise<string> {
  void _messages;
  const chunkSize = Math.max(180, Math.ceil(source.length / 14));
  for (let index = 0; index < source.length; index += chunkSize) {
    if (options.signal?.aborted) {
      throw new LlmError("生成已取消", { code: "aborted", retryable: false });
    }
    const chunk = source.slice(index, index + chunkSize);
    options.onDelta?.(chunk);
    await wait(24, options.signal);
  }
  options.onFinish?.({ finishReason: "stop" });
  return source;
}

/**
 * Deterministic provider used when no DeepSeek key is configured and in local
 * demos/tests. The UI labels this mode explicitly so it is never mistaken for
 * real model output.
 */
export function createMockProvider(stack: StackId = "react"): LlmProvider {
  const source = stack === "vue" ? VUE_MOCK_PROJECT_SOURCE : MOCK_PROJECT_SOURCE;
  return {
    mode: "mock",
    generateJson: mockJson,
    streamText: (messages, options) => mockStream(source, messages, options),
  };
}
