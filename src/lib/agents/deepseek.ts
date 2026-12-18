import { type JsonTask, type LlmMessage, type LlmProvider, LlmError, isAbortError } from "./gateway";

type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

export interface DeepSeekProviderOptions {
  apiKey: string;
  baseUrl: string;
  model: string;
  fetchImpl?: FetchLike;
  retryDelayMs?: number;
}

interface Deadline {
  signal: AbortSignal;
  timedOut: () => boolean;
  cleanup: () => void;
}

function createDeadline(signal: AbortSignal | undefined, timeoutMs: number): Deadline {
  const controller = new AbortController();
  let timedOut = false;
  const timer = setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, timeoutMs);
  const onAbort = () => controller.abort();
  if (signal) {
    if (signal.aborted) controller.abort();
    else signal.addEventListener("abort", onAbort, { once: true });
  }
  return {
    signal: controller.signal,
    timedOut: () => timedOut,
    cleanup: () => {
      clearTimeout(timer);
      signal?.removeEventListener("abort", onAbort);
    },
  };
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function mapFetchFailure(
  error: unknown,
  externalSignal: AbortSignal | undefined,
  deadline: Deadline,
): LlmError {
  if (externalSignal?.aborted) {
    return new LlmError("生成已取消", { code: "aborted", retryable: false });
  }
  if (deadline.timedOut()) {
    return new LlmError("模型请求超时", { code: "timeout", retryable: true });
  }
  if (error instanceof LlmError) return error;
  return new LlmError("无法连接模型服务，请稍后重试", {
    code: "network",
    retryable: true,
    detail: isAbortError(error) ? error.name : undefined,
  });
}

function mapHttpFailure(status: number, detail: string): LlmError {
  if (status === 401 || status === 403) {
    return new LlmError("模型服务鉴权失败，请检查服务端 DeepSeek key", {
      code: "auth",
      retryable: false,
      status,
      detail,
    });
  }
  if (status === 429) {
    return new LlmError("模型服务正在限流，请稍后重试", {
      code: "rate-limited",
      retryable: true,
      status,
      detail,
    });
  }
  if (status >= 500) {
    return new LlmError("模型服务暂时不可用，请稍后重试", {
      code: "upstream",
      retryable: true,
      status,
      detail,
    });
  }
  return new LlmError(`模型请求失败（HTTP ${status}）`, {
    code: "bad-request",
    retryable: false,
    status,
    detail,
  });
}

/**
 * DeepSeek JSON 输出可能带 fence 或前后说明。先按整体解析，失败时再截取
 * 第一个对象范围。最终仍不合法时抛出 retryable 错误，由上层再试一次。
 */
export function parseJsonContent(content: string): unknown {
  const source = content.replace(/^\uFEFF/, "").trim();
  const fenced = /```(?:json)?\s*([\s\S]*?)```/i.exec(source);
  const candidate = fenced?.[1]?.trim() ?? source;

  try {
    return JSON.parse(candidate) as unknown;
  } catch {
    const start = candidate.indexOf("{");
    const end = candidate.lastIndexOf("}");
    if (start !== -1 && end > start) {
      try {
        return JSON.parse(candidate.slice(start, end + 1)) as unknown;
      } catch {
        // fall through to the descriptive error
      }
    }
  }
  throw new LlmError("模型返回的 JSON 无法解析", { code: "invalid-json", retryable: true });
}

function endpointFor(baseUrl: string): string {
  const trimmed = baseUrl.replace(/\/+$/, "");
  return trimmed.endsWith("/chat/completions") ? trimmed : `${trimmed}/chat/completions`;
}

/**
 * OpenAI 兼容 Chat Completions 的 DeepSeek 客户端。
 * 网络请求、超时、取消和 JSON 解析集中在服务端；key 永不进入客户端。
 */
export function createDeepSeekProvider(options: DeepSeekProviderOptions): LlmProvider {
  const fetchImpl: FetchLike = options.fetchImpl ?? ((input, init) => globalThis.fetch(input, init));
  const endpoint = endpointFor(options.baseUrl);
  const retryDelayMs = options.retryDelayMs ?? 250;

  async function requestJsonOnce(
    task: JsonTask,
    messages: LlmMessage[],
    callOptions: Parameters<LlmProvider["generateJson"]>[2],
  ): Promise<unknown> {
    const deadline = createDeadline(callOptions.signal, callOptions.timeoutMs);
    try {
      let response: Response;
      try {
        response = await fetchImpl(endpoint, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${options.apiKey}`,
          },
          body: JSON.stringify({
            model: options.model,
            messages,
            stream: false,
            temperature: task === "plan" ? 0.2 : 0.1,
            max_tokens: callOptions.maxOutputTokens,
            response_format: { type: "json_object" },
          }),
          signal: deadline.signal,
        });
      } catch (error) {
        throw mapFetchFailure(error, callOptions.signal, deadline);
      }

      if (!response.ok) {
        const detail = await response.text().catch(() => "");
        throw mapHttpFailure(response.status, detail.slice(0, 1_000));
      }

      let payload: unknown;
      try {
        payload = await response.json();
      } catch (error) {
        throw mapFetchFailure(error, callOptions.signal, deadline);
      }

      const content = extractMessageContent(payload);
      if (!content) {
        throw new LlmError("模型返回了空内容", { code: "empty-response", retryable: true });
      }
      return parseJsonContent(content);
    } finally {
      deadline.cleanup();
    }
  }

  async function generateJson(
    task: JsonTask,
    messages: LlmMessage[],
    callOptions: Parameters<LlmProvider["generateJson"]>[2],
  ): Promise<unknown> {
    let lastError: unknown;
    for (let attempt = 0; attempt < 2; attempt += 1) {
      try {
        return await requestJsonOnce(task, messages, callOptions);
      } catch (error) {
        lastError = error;
        const shouldRetry =
          error instanceof LlmError && error.retryable && !callOptions.signal?.aborted;
        if (!shouldRetry || attempt === 1) throw error;
        await delay(retryDelayMs);
      }
    }
    throw lastError instanceof Error ? lastError : new LlmError("模型请求失败", { code: "unknown", retryable: false });
  }

  async function streamText(
    messages: LlmMessage[],
    callOptions: Parameters<LlmProvider["streamText"]>[1],
  ): Promise<string> {
    const deadline = createDeadline(callOptions.signal, callOptions.timeoutMs);
    let reader: ReadableStreamDefaultReader<Uint8Array> | undefined;
    try {
      let response: Response;
      try {
        response = await fetchImpl(endpoint, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${options.apiKey}`,
          },
          body: JSON.stringify({
            model: options.model,
            messages,
            stream: true,
            temperature: 0.55,
            max_tokens: callOptions.maxOutputTokens,
          }),
          signal: deadline.signal,
        });
      } catch (error) {
        throw mapFetchFailure(error, callOptions.signal, deadline);
      }

      if (!response.ok) {
        const detail = await response.text().catch(() => "");
        throw mapHttpFailure(response.status, detail.slice(0, 1_000));
      }
      if (!response.body) {
        throw new LlmError("模型响应为空", { code: "empty-response", retryable: true });
      }

      reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";
      let full = "";
      let finished = false;
      let finishReason: string | null = null;

      while (!finished) {
        let chunk: ReadableStreamReadResult<Uint8Array>;
        try {
          chunk = await reader.read();
        } catch (error) {
          throw mapFetchFailure(error, callOptions.signal, deadline);
        }
        if (chunk.done) break;
        buffer += decoder.decode(chunk.value, { stream: true });

        let newline = buffer.indexOf("\n");
        while (newline !== -1) {
          const line = buffer.slice(0, newline).trim();
          buffer = buffer.slice(newline + 1);
          if (line.startsWith("data:")) {
            const data = line.slice(5).trim();
            if (data === "[DONE]") {
              finished = true;
              break;
            }
            const parsed = parseStreamLine(data);
            if (parsed.finishReason) finishReason = parsed.finishReason;
            if (parsed.delta) {
              full += parsed.delta;
              try {
                callOptions.onDelta?.(parsed.delta);
              } catch {
                // A broken observer must never break generation.
              }
            }
          }
          newline = buffer.indexOf("\n");
        }
      }

      if (!full) {
        throw new LlmError("模型没有返回内容", { code: "empty-response", retryable: true });
      }
      try {
        callOptions.onFinish?.({ finishReason });
      } catch {
        // Observers are advisory; never let them change the generation result.
      }
      return full;
    } catch (error) {
      throw mapFetchFailure(error, callOptions.signal, deadline);
    } finally {
      deadline.cleanup();
      if (reader) {
        try {
          await reader.cancel();
        } catch {
          // already closed/cancelled
        }
      }
    }
  }

  return { mode: "deepseek", generateJson, streamText };
}

function parseStreamLine(data: string): { delta: string | null; finishReason: string | null } {
  let parsed: unknown;
  try {
    parsed = JSON.parse(data);
  } catch {
    throw new LlmError("模型流式响应格式错误", { code: "invalid-stream", retryable: false });
  }
  if (typeof parsed === "object" && parsed !== null && "error" in parsed) {
    const error = (parsed as { error?: { message?: unknown } }).error;
    throw new LlmError("模型流式响应返回错误", {
      code: "upstream",
      retryable: false,
      detail: typeof error?.message === "string" ? error.message.slice(0, 500) : undefined,
    });
  }
  const choices = (parsed as { choices?: unknown }).choices;
  if (!Array.isArray(choices)) return { delta: null, finishReason: null };
  const first = choices[0] as
    | { delta?: { content?: unknown }; finish_reason?: unknown }
    | undefined;
  return {
    delta:
      typeof first?.delta?.content === "string" && first.delta.content.length > 0
        ? first.delta.content
        : null,
    finishReason:
      typeof first?.finish_reason === "string" && first.finish_reason.length > 0
        ? first.finish_reason
        : null,
  };
}

function extractMessageContent(payload: unknown): string | null {
  const choices = (payload as { choices?: unknown }).choices;
  if (!Array.isArray(choices)) return null;
  const first = choices[0] as { message?: { content?: unknown } } | undefined;
  return typeof first?.message?.content === "string" ? first.message.content : null;
}
