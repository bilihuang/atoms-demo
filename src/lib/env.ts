import { z } from "zod";

export const LLM_MODES = ["mock", "deepseek"] as const;
export type LlmMode = (typeof LLM_MODES)[number];

export interface AppConfig {
  databaseUrl: string;
  llm: {
    mode: LlmMode;
    apiKey?: string;
    baseUrl: string;
    model: string;
    semanticReview: boolean;
    jsonTimeoutMs: number;
    buildTimeoutMs: number;
    maxOutputTokens: number;
  };
  limits: {
    maxPromptChars: number;
    maxRunsPerDay: number;
    maxProjectChars: number;
    kvKeyMax: number;
    kvValueBytes: number;
    kvMaxKeys: number;
  };
}

function parseBoolean(value: string | undefined, fallback: boolean): boolean {
  const normalized = value?.trim().toLowerCase();
  if (!normalized) return fallback;
  if (["1", "true", "on", "yes"].includes(normalized)) return true;
  if (["0", "false", "off", "no"].includes(normalized)) return false;
  throw new Error(`无法解析布尔配置值: ${value}`);
}

function parsePositiveInt(
  name: string,
  value: string | undefined,
  fallback: number,
  max?: number,
): number {
  const normalized = value?.trim();
  if (!normalized) return fallback;
  if (!/^\d+$/.test(normalized)) {
    throw new Error(`${name} 必须是非负整数`);
  }
  const parsed = Number.parseInt(normalized, 10);
  if (!Number.isSafeInteger(parsed) || parsed <= 0) {
    throw new Error(`${name} 必须是正整数`);
  }
  if (max !== undefined && parsed > max) {
    throw new Error(`${name} 不能大于 ${max}`);
  }
  return parsed;
}

function resolveMode(source: Record<string, string | undefined>): {
  mode: LlmMode;
  apiKey?: string;
} {
  const rawMode = source.LLM_MODE?.trim().toLowerCase();
  const apiKey = source.DEEPSEEK_API_KEY?.trim() || undefined;

  if (rawMode === "mock") return { mode: "mock", apiKey };
  if (rawMode === "deepseek") {
    if (!apiKey) {
      throw new Error("LLM_MODE=deepseek 时必须配置 DEEPSEEK_API_KEY");
    }
    return { mode: "deepseek", apiKey };
  }
  if (rawMode) {
    throw new Error(`LLM_MODE 只支持 mock 或 deepseek，收到: ${rawMode}`);
  }
  return apiKey ? { mode: "deepseek", apiKey } : { mode: "mock", apiKey };
}

const urlSchema = z.string().trim().url();

/**
 * 解析并校验服务端配置。集中在此处是为了让“缺少 key 时退回 mock”
 * 的规则只有一个来源，并能在不触碰真实网络的情况下做单测。
 */
export function parseEnv(source: Record<string, string | undefined>): AppConfig {
  const databaseUrl = source.DATABASE_URL?.trim();
  if (!databaseUrl) {
    throw new Error("缺少 DATABASE_URL");
  }

  const baseUrl = (source.DEEPSEEK_BASE_URL?.trim() || "https://api.deepseek.com").replace(/\/+$/, "");
  if (!urlSchema.safeParse(baseUrl).success) {
    throw new Error("DEEPSEEK_BASE_URL 必须是合法 URL");
  }

  const { mode, apiKey } = resolveMode(source);

  return {
    databaseUrl,
    llm: {
      mode,
      apiKey,
      baseUrl,
      model: source.DEEPSEEK_MODEL?.trim() || "deepseek-chat",
      semanticReview: parseBoolean(source.NEVE_SEMANTIC_REVIEW, true),
      jsonTimeoutMs: parsePositiveInt("LLM_JSON_TIMEOUT_MS", source.LLM_JSON_TIMEOUT_MS, 60_000, 240_000),
      buildTimeoutMs: parsePositiveInt("LLM_BUILD_TIMEOUT_MS", source.LLM_BUILD_TIMEOUT_MS, 240_000, 290_000),
      maxOutputTokens: parsePositiveInt("LLM_MAX_OUTPUT_TOKENS", source.LLM_MAX_OUTPUT_TOKENS, 16_000, 32_000),
    },
    limits: {
      maxPromptChars: parsePositiveInt("MAX_PROMPT_CHARS", source.MAX_PROMPT_CHARS, 2_000, 20_000),
      maxRunsPerDay: parsePositiveInt("MAX_RUNS_PER_DAY", source.MAX_RUNS_PER_DAY, 20, 1_000),
      // New React project source limit. MAX_HTML_CHARS is accepted as a
      // backward-compatible fallback for existing deployments.
      maxProjectChars: parsePositiveInt(
        "MAX_PROJECT_CHARS",
        source.MAX_PROJECT_CHARS ?? source.MAX_HTML_CHARS,
        200_000,
        1_000_000,
      ),
      kvKeyMax: 100,
      kvValueBytes: 64 * 1024,
      kvMaxKeys: 200,
    },
  };
}

let cachedConfig: AppConfig | null = null;

export function getConfig(): AppConfig {
  if (!cachedConfig) {
    cachedConfig = parseEnv(process.env);
  }
  return cachedConfig;
}

/** 测试或本地脚本需要重新读取环境变量时使用。 */
export function resetConfigCache(): void {
  cachedConfig = null;
}
