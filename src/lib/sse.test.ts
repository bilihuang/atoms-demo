import { describe, expect, it } from "vitest";
import { encodeSseEvent, SseParser } from "./sse";
import type { RunEvent } from "./types";

const event: RunEvent = { type: "run.started", runId: "run-1" };
const message: RunEvent = {
  type: "step",
  stepId: "plan",
  agent: "bili",
  label: "拆解需求",
  status: "running",
};

describe("SSE encoding and parsing", () => {
  it("round-trips an event", () => {
    const parser = new SseParser();
    const events = parser.push(encodeSseEvent(event));
    expect(events).toEqual([event]);
  });

  it("handles events split at arbitrary chunk boundaries", () => {
    const raw = encodeSseEvent(event) + encodeSseEvent(message);
    for (let split = 1; split < raw.length; split += 1) {
      const parser = new SseParser();
      const events = [...parser.push(raw.slice(0, split)), ...parser.push(raw.slice(split))];
      expect(events).toEqual([event, message]);
    }
  });

  it("handles multiple events in one chunk and ignores heartbeat comments", () => {
    const parser = new SseParser();
    const events = parser.push(`: ping\n\n${encodeSseEvent(event)}: ping\n\n${encodeSseEvent(message)}`);
    expect(events).toEqual([event, message]);
  });

  it("handles CRLF line endings", () => {
    const parser = new SseParser();
    const events = parser.push(`data: ${JSON.stringify(event)}\r\n\r\n`);
    expect(events).toEqual([event]);
  });

  it("reports but skips invalid JSON and invalid event shapes", () => {
    const invalid: string[] = [];
    const parser = new SseParser((reason) => invalid.push(reason));
    const events = parser.push(`data: not-json\n\ndata: {"kind":"other"}\n\n${encodeSseEvent(event)}`);
    expect(events).toEqual([event]);
    expect(invalid).toEqual(["invalid JSON", "invalid event shape"]);
  });

  it("flushes a final frame without a trailing blank line", () => {
    const parser = new SseParser();
    expect(parser.push(`data: ${JSON.stringify(event)}`)).toEqual([]);
    expect(parser.finish()).toEqual([event]);
  });
});
