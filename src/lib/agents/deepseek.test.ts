import { describe, expect, it } from "vitest";
import { createDeepSeekProvider, parseJsonContent } from "./deepseek";
import type { LlmError } from "./gateway";

type FakeFetch = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

const messages = [{ role: "user" as const, content: "build a todo app" }];

function jsonResponse(content: string, status = 200): Response {
  return new Response(
    JSON.stringify({ choices: [{ message: { content } }] }),
    { status, headers: { "Content-Type": "application/json" } },
  );
}

function createProvider(fetchImpl: FakeFetch, retryDelayMs = 0) {
  return createDeepSeekProvider({
    apiKey: "test-key",
    baseUrl: "https://example.com/v1/",
    model: "test-model",
    fetchImpl,
    retryDelayMs,
  });
}

describe("parseJsonContent", () => {
  it("parses JSON, fenced JSON and JSON surrounded by prose", () => {
    expect(parseJsonContent('{"ok":true}')).toEqual({ ok: true });
    expect(parseJsonContent('```json\n{"ok":true}\n```')).toEqual({ ok: true });
    expect(parseJsonContent('Here you go: {"ok":true} — done')).toEqual({ ok: true });
  });

  it("throws an invalid-json error for unparseable content", () => {
    expect(() => parseJsonContent("not json")).toThrowError(/JSON/);
  });
});

describe("DeepSeek provider", () => {
  it("posts an OpenAI-compatible request and validates JSON content", async () => {
    let captured: { url: string; init?: RequestInit } | undefined;
    const fetchImpl: FakeFetch = async (input, init) => {
      captured = { url: String(input), init };
      return jsonResponse('```json\n{"title":"Demo","summary":"ok","planSteps":[],"acceptance":[],"dataKeys":[]}\n```');
    };
    const provider = createProvider(fetchImpl);
    const result = await provider.generateJson("plan", messages, {
      timeoutMs: 1000,
      maxOutputTokens: 500,
    });

    expect(provider.mode).toBe("deepseek");
    expect(result).toMatchObject({ title: "Demo" });
    expect(captured?.url).toBe("https://example.com/v1/chat/completions");
    expect(captured?.init?.method).toBe("POST");
    expect(new Headers(captured?.init?.headers).get("Authorization")).toBe("Bearer test-key");
    expect(JSON.parse(String(captured?.init?.body))).toMatchObject({
      model: "test-model",
      stream: false,
      response_format: { type: "json_object" },
    });
  });

  it("retries once on invalid JSON and then fails", async () => {
    let calls = 0;
    const fetchImpl: FakeFetch = async () => {
      calls += 1;
      return jsonResponse("this is not json");
    };
    const provider = createProvider(fetchImpl);
    const promise = provider.generateJson("review", messages, {
      timeoutMs: 1000,
      maxOutputTokens: 500,
    });
    await expect(promise).rejects.toMatchObject({ code: "invalid-json" } satisfies Partial<LlmError>);
    expect(calls).toBe(2);
  });

  it("does not retry an auth failure", async () => {
    let calls = 0;
    const fetchImpl: FakeFetch = async () => {
      calls += 1;
      return new Response("denied", { status: 401 });
    };
    const provider = createProvider(fetchImpl);
    await expect(
      provider.generateJson("plan", messages, { timeoutMs: 1000, maxOutputTokens: 500 }),
    ).rejects.toMatchObject({ code: "auth" } satisfies Partial<LlmError>);
    expect(calls).toBe(1);
  });

  it("maps a timeout to a retryable timeout error", async () => {
    let calls = 0;
    const hangingFetch: FakeFetch = (_input, init) => {
      calls += 1;
      return new Promise<Response>((_resolve, reject) => {
        const signal = init?.signal;
        if (!signal) {
          reject(new Error("missing signal"));
          return;
        }
        if (signal.aborted) {
          reject(new DOMException("aborted", "AbortError"));
          return;
        }
        signal.addEventListener(
          "abort",
          () => reject(new DOMException("aborted", "AbortError")),
          { once: true },
        );
      });
    };
    const provider = createProvider(hangingFetch);
    await expect(
      provider.generateJson("plan", messages, { timeoutMs: 5, maxOutputTokens: 500 }),
    ).rejects.toMatchObject({ code: "timeout", retryable: true } satisfies Partial<LlmError>);
    expect(calls).toBe(2);
  });

  it("stops immediately when the caller aborts", async () => {
    let calls = 0;
    const hangingFetch: FakeFetch = (_input, init) => {
      calls += 1;
      return new Promise<Response>((_resolve, reject) => {
        const signal = init?.signal;
        signal?.addEventListener(
          "abort",
          () => reject(new DOMException("aborted", "AbortError")),
          { once: true },
        );
      });
    };
    const controller = new AbortController();
    const provider = createProvider(hangingFetch);
    const promise = provider.generateJson("plan", messages, {
      timeoutMs: 5000,
      maxOutputTokens: 500,
      signal: controller.signal,
    });
    controller.abort();
    await expect(promise).rejects.toMatchObject({ code: "aborted" } satisfies Partial<LlmError>);
    expect(calls).toBeLessThanOrEqual(2);
  });

  it("streams text deltas and returns the complete HTML", async () => {
    const encoder = new TextEncoder();
    const full = [
      'data: {"choices":[{"delta":{"content":"<!DOCTYPE html>"}}]}\n\n',
      'data: {"choices":[{"delta":{"content":"<html><body><script>"}}]}\n\n',
      'data: {"choices":[{"delta":{"content":"console.error(\\"x\\");</script></body></html>"}}]}\n\n',
      'data: {"choices":[{"delta":{},"finish_reason":"length"}]}\n\n',
      "data: [DONE]\n\n",
    ].join("");
    const fetchImpl: FakeFetch = async () =>
      new Response(
        new ReadableStream({
          start(controller) {
            // Deliberately split inside a data line.
            controller.enqueue(encoder.encode(full.slice(0, 37)));
            controller.enqueue(encoder.encode(full.slice(37)));
            controller.close();
          },
        }),
        { status: 200, headers: { "Content-Type": "text/event-stream" } },
      );

    const provider = createProvider(fetchImpl);
    const deltas: string[] = [];
    let finishReason: string | null | undefined;
    const text = await provider.streamText(messages, {
      timeoutMs: 2000,
      maxOutputTokens: 1000,
      onDelta: (delta) => deltas.push(delta),
      onFinish: (info) => {
        finishReason = info.finishReason;
      },
    });
    expect(text).toBe('<!DOCTYPE html><html><body><script>console.error("x");</script></body></html>');
    expect(deltas.join("")).toBe(text);
    expect(finishReason).toBe("length");
  });
});
