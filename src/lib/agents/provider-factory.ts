import type { AppConfig } from "@/lib/env";
import { createDeepSeekProvider } from "./deepseek";
import type { LlmProvider } from "./gateway";
import { createMockProvider } from "./mock";

/** Select the single server-side model gateway for a given configuration. */
export function createLlmProvider(config: AppConfig): LlmProvider {
  if (config.llm.mode === "mock") {
    return createMockProvider();
  }
  if (!config.llm.apiKey) {
    throw new Error("DeepSeek mode requires DEEPSEEK_API_KEY");
  }
  return createDeepSeekProvider({
    apiKey: config.llm.apiKey,
    baseUrl: config.llm.baseUrl,
    model: config.llm.model,
  });
}
