import type { LlmMode } from "@/lib/env";

export type LlmMessage = {
  role: "system" | "user" | "assistant";
  content: string;
};

export type JsonTask = "plan" | "review";

export interface ModelCallOptions {
  signal?: AbortSignal;
  timeoutMs: number;
  maxOutputTokens: number;
}

export interface StreamFinishInfo {
  /** Provider finish_reason. "length" means the output hit the token budget and may be cut off. */
  finishReason: string | null;
}

export interface StreamCallOptions extends ModelCallOptions {
  onDelta?: (delta: string) => void;
  onFinish?: (info: StreamFinishInfo) => void;
}

export interface LlmProvider {
  readonly mode: LlmMode;
  generateJson(task: JsonTask, messages: LlmMessage[], options: ModelCallOptions): Promise<unknown>;
  streamText(messages: LlmMessage[], options: StreamCallOptions): Promise<string>;
}

export class LlmError extends Error {
  readonly code: string;
  readonly retryable: boolean;
  readonly status?: number;
  readonly detail?: string;

  constructor(
    message: string,
    options: { code: string; retryable: boolean; status?: number; detail?: string } = {
      code: "unknown",
      retryable: false,
    },
  ) {
    super(message);
    this.name = "LlmError";
    this.code = options.code;
    this.retryable = options.retryable;
    this.status = options.status;
    this.detail = options.detail;
  }
}

export function isAbortError(error: unknown): error is DOMException {
  return (
    error instanceof DOMException && (error.name === "AbortError" || error.name === "TimeoutError")
  );
}
