import type { RunEvent } from "@/lib/types";

/** Parent process (Next.js) only writes newline-delimited SSE frames. */
export function encodeSseEvent(event: RunEvent): string {
  return `data: ${JSON.stringify(event)}\n\n`;
}

export const SSE_HEARTBEAT = ": ping\n\n";

function isRunEvent(value: unknown): value is RunEvent {
  return (
    typeof value === "object" &&
    value !== null &&
    typeof (value as { type?: unknown }).type === "string"
  );
}

/**
 * Incremental SSE parser for browser fetch streams. Frames may be split at any
 * byte boundary; callers should pass finished text chunks from TextDecoder.
 */
export class SseParser {
  private buffer = "";

  constructor(private readonly onInvalid?: (reason: string, raw: string) => void) {}

  push(chunk: string): RunEvent[] {
    this.buffer = (this.buffer + chunk).replace(/\r\n/g, "\n");
    const events: RunEvent[] = [];
    let splitAt = this.buffer.indexOf("\n\n");
    while (splitAt !== -1) {
      const block = this.buffer.slice(0, splitAt);
      this.buffer = this.buffer.slice(splitAt + 2);
      const event = this.parseBlock(block);
      if (event) events.push(event);
      splitAt = this.buffer.indexOf("\n\n");
    }
    return events;
  }

  finish(): RunEvent[] {
    const block = this.buffer;
    this.buffer = "";
    if (!block.trim()) return [];
    const event = this.parseBlock(block);
    return event ? [event] : [];
  }

  private parseBlock(block: string): RunEvent | null {
    const dataLines = block
      .split("\n")
      .filter((line) => line.startsWith("data:"))
      .map((line) => line.slice(5).replace(/^ /, ""));
    if (dataLines.length === 0) return null;

    const raw = dataLines.join("\n");
    try {
      const parsed: unknown = JSON.parse(raw);
      if (!isRunEvent(parsed)) {
        this.onInvalid?.("invalid event shape", raw);
        return null;
      }
      return parsed;
    } catch {
      this.onInvalid?.("invalid JSON", raw);
      return null;
    }
  }
}
