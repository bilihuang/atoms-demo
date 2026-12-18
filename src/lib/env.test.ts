import { describe, expect, it } from "vitest";
import { parseEnv } from "./env";

const base = {
  DATABASE_URL: "postgres://atoms:atoms@localhost:55432/atoms",
} satisfies Record<string, string>;

describe("parseEnv", () => {
  it("falls back to mock when no DeepSeek key is present", () => {
    const config = parseEnv({ ...base });
    expect(config.llm.mode).toBe("mock");
    expect(config.llm.apiKey).toBeUndefined();
    expect(config.llm.model).toBe("deepseek-chat");
    expect(config.llm.semanticReview).toBe(true);
    expect(config.llm.maxOutputTokens).toBe(16_000);
    expect(config.limits.maxRunsPerDay).toBe(20);
  });

  it("uses DeepSeek automatically when a key is configured", () => {
    const config = parseEnv({ ...base, DEEPSEEK_API_KEY: "test-key" });
    expect(config.llm.mode).toBe("deepseek");
    expect(config.llm.apiKey).toBe("test-key");
  });

  it("honours an explicit mock override even when a key exists", () => {
    const config = parseEnv({ ...base, DEEPSEEK_API_KEY: "test-key", LLM_MODE: "mock" });
    expect(config.llm.mode).toBe("mock");
  });

  it("rejects deepseek mode without a key", () => {
    expect(() => parseEnv({ ...base, LLM_MODE: "deepseek" })).toThrow(/DEEPSEEK_API_KEY/);
  });

  it("rejects an unknown mode", () => {
    expect(() => parseEnv({ ...base, LLM_MODE: "openai" })).toThrow(/LLM_MODE/);
  });

  it("requires DATABASE_URL", () => {
    expect(() => parseEnv({})).toThrow(/DATABASE_URL/);
  });

  it("rejects invalid numbers and booleans", () => {
    expect(() => parseEnv({ ...base, MAX_RUNS_PER_DAY: "abc" })).toThrow(/MAX_RUNS_PER_DAY/);
    expect(() => parseEnv({ ...base, MAX_RUNS_PER_DAY: "0" })).toThrow(/MAX_RUNS_PER_DAY/);
    expect(() => parseEnv({ ...base, NEVE_SEMANTIC_REVIEW: "maybe" })).toThrow(/布尔/);
  });

  it("supports disabling semantic review and overriding limits", () => {
    const config = parseEnv({
      ...base,
      NEVE_SEMANTIC_REVIEW: "off",
      MAX_PROMPT_CHARS: "1200",
      MAX_RUNS_PER_DAY: "5",
      DEEPSEEK_BASE_URL: "https://example.com/v1/",
      DEEPSEEK_MODEL: "custom-model",
    });
    expect(config.llm.semanticReview).toBe(false);
    expect(config.llm.baseUrl).toBe("https://example.com/v1");
    expect(config.llm.model).toBe("custom-model");
    expect(config.limits.maxPromptChars).toBe(1200);
    expect(config.limits.maxRunsPerDay).toBe(5);
  });

  it("uses the project source limit with a legacy HTML env fallback", () => {
    expect(parseEnv({ ...base }).limits.maxProjectChars).toBe(200_000);
    expect(parseEnv({ ...base, MAX_PROJECT_CHARS: "1234" }).limits.maxProjectChars).toBe(1234);
    expect(parseEnv({ ...base, MAX_HTML_CHARS: "4321" }).limits.maxProjectChars).toBe(4321);
    expect(
      parseEnv({ ...base, MAX_PROJECT_CHARS: "1234", MAX_HTML_CHARS: "4321" }).limits
        .maxProjectChars,
    ).toBe(1234);
  });

  it("rejects an invalid base URL", () => {
    expect(() => parseEnv({ ...base, DEEPSEEK_BASE_URL: "not a url" })).toThrow(/DEEPSEEK_BASE_URL/);
  });
});
