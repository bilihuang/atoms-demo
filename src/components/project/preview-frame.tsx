"use client";

import { useEffect, useRef } from "react";
import { cn } from "@/lib/cn";
import { readApiError } from "@/lib/client-api";
import { serializeKvValue, validateKvKey } from "@/lib/kv";
import { PREVIEW_SANDBOX, composePreviewDocument } from "@/lib/preview";
import { PREVIEW_RUNTIME_SOURCE } from "@/lib/preview-runtime";
import {
  parseRuntimeMessage,
  storageFailure,
  storageSuccess,
  type PreviewLogEntry,
  type RuntimeMessage,
} from "@/lib/preview-bridge";

interface PreviewFrameProps {
  html: string;
  storageEndpoint: string;
  title: string;
  reloadKey?: number;
  onLog?: (entry: PreviewLogEntry) => void;
  className?: string;
}

function logId(): string {
  return `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

/**
 * Renders generated HTML in a sandboxed iframe and bridges storage/console
 * messages to the host. The listener is attached before srcDoc is set, so a
 * generated app can use window.atoms.storage from its very first script.
 */
export function PreviewFrame({
  html,
  storageEndpoint,
  title,
  reloadKey = 0,
  onLog,
  className,
}: PreviewFrameProps) {
  const iframeRef = useRef<HTMLIFrameElement>(null);

  useEffect(() => {
    const pending = new Set<AbortController>();

    async function handleStorageRequest(
      message: Extract<RuntimeMessage, { type: "storage:request" }>,
      respond: (payload: unknown) => void,
    ): Promise<void> {
      const endpoint = storageEndpoint;

      if (message.op === "keys") {
        const controller = new AbortController();
        pending.add(controller);
        try {
          const response = await fetch(`${endpoint}?keys=1`, {
            cache: "no-store",
            signal: controller.signal,
          });
          if (!response.ok) {
            const { message: error } = await readApiError(response);
            respond(storageFailure(message.id, error));
            return;
          }
          const data = (await response.json()) as { keys?: unknown };
          if (!Array.isArray(data.keys) || !data.keys.every((item) => typeof item === "string")) {
            respond(storageFailure(message.id, "存储服务返回了无效的键列表。"));
            return;
          }
          respond(storageSuccess(message.id, data.keys));
        } catch {
          if (!controller.signal.aborted) {
            respond(storageFailure(message.id, "存储服务暂时不可用，请稍后重试。"));
          }
        } finally {
          pending.delete(controller);
        }
        return;
      }

      const keyResult = validateKvKey(message.key);
      if (!keyResult.ok) {
        respond(storageFailure(message.id, keyResult.error));
        return;
      }
      const key = keyResult.key;

      if (message.op === "set") {
        const valueResult = serializeKvValue(message.value);
        if (!valueResult.ok) {
          respond(storageFailure(message.id, valueResult.error));
          return;
        }
        const controller = new AbortController();
        pending.add(controller);
        try {
          const response = await fetch(endpoint, {
            method: "PUT",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ key, value: valueResult.value }),
            cache: "no-store",
            signal: controller.signal,
          });
          if (!response.ok) {
            const { message: error } = await readApiError(response);
            respond(storageFailure(message.id, error));
            return;
          }
          respond(storageSuccess(message.id, true));
        } catch {
          if (!controller.signal.aborted) {
            respond(storageFailure(message.id, "保存失败，请稍后重试。"));
          }
        } finally {
          pending.delete(controller);
        }
        return;
      }

      if (message.op === "remove") {
        const controller = new AbortController();
        pending.add(controller);
        try {
          const response = await fetch(`${endpoint}?key=${encodeURIComponent(key)}`, {
            method: "DELETE",
            cache: "no-store",
            signal: controller.signal,
          });
          if (!response.ok) {
            const { message: error } = await readApiError(response);
            respond(storageFailure(message.id, error));
            return;
          }
          respond(storageSuccess(message.id, true));
        } catch {
          if (!controller.signal.aborted) {
            respond(storageFailure(message.id, "删除失败，请稍后重试。"));
          }
        } finally {
          pending.delete(controller);
        }
        return;
      }

      // get
      const controller = new AbortController();
      pending.add(controller);
      try {
        const response = await fetch(`${endpoint}?key=${encodeURIComponent(key)}`, {
          cache: "no-store",
          signal: controller.signal,
        });
        if (!response.ok) {
          const { message: error } = await readApiError(response);
          respond(storageFailure(message.id, error));
          return;
        }
        const data = (await response.json()) as { value?: unknown };
        respond(storageSuccess(message.id, data.value ?? null));
      } catch {
        if (!controller.signal.aborted) {
          respond(storageFailure(message.id, "读取失败，请稍后重试。"));
        }
      } finally {
        pending.delete(controller);
      }
    }

    function handleMessage(event: MessageEvent): void {
      if (event.source !== iframeRef.current?.contentWindow) return;
      const message = parseRuntimeMessage(event.data);
      if (!message) return;

      if (message.type === "ready") return;
      if (message.type === "console") {
        onLog?.({
          id: logId(),
          level: message.level,
          message: message.message,
          at: Date.now(),
        });
        return;
      }

      const respond = (payload: unknown): void => {
        iframeRef.current?.contentWindow?.postMessage(payload, "*");
      };
      void handleStorageRequest(message, respond);
    }

    window.addEventListener("message", handleMessage);
    return () => {
      window.removeEventListener("message", handleMessage);
      for (const controller of pending) controller.abort();
      pending.clear();
    };
  }, [onLog, storageEndpoint]);

  // Set srcdoc imperatively after the message listener is installed. Setting it
  // through state in an effect would make the iframe load one render before the
  // bridge listener is ready; this ordering is the security/correctness contract.
  useEffect(() => {
    const iframe = iframeRef.current;
    if (!iframe) return;
    iframe.srcdoc = composePreviewDocument(html, PREVIEW_RUNTIME_SOURCE);
  }, [html, reloadKey]);

  return (
    <iframe
      key={reloadKey}
      ref={iframeRef}
      title={title}
      sandbox={PREVIEW_SANDBOX}
      referrerPolicy="no-referrer"
      className={cn("h-full w-full border-0 bg-paper-strong", className)}
    />
  );
}
