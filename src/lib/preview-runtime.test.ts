import { runInNewContext } from "node:vm";
import { describe, expect, it } from "vitest";
import { PREVIEW_RUNTIME_SOURCE } from "./preview-runtime";

type RuntimeListener = (event: { source: unknown; data: unknown }) => void;
interface StorageMessage {
  source?: string;
  type?: string;
  id?: string;
  op?: string;
  value?: unknown;
}
interface RuntimeWindow {
  parent: { postMessage(message: unknown, targetOrigin: string): void };
  addEventListener(type: string, listener: RuntimeListener): void;
  atoms?: { storage: { set(key: string, value: unknown): Promise<unknown> } };
}

describe("preview runtime storage bridge", () => {
  it("turns Vue reactive proxies into a structured-cloneable JSON snapshot", async () => {
    let messageListener: RuntimeListener | undefined;
    const requests: StorageMessage[] = [];
    const parent = {
      postMessage(message: unknown): void {
        const candidate = message as StorageMessage;
        if (candidate.type !== "storage:request" || !candidate.id) return;

        // Mirror the real iframe boundary: postMessage uses structured clone,
        // which throws for Proxy instances.
        const cloned = structuredClone(candidate);
        requests.push(cloned);
        messageListener?.({
          source: parent,
          data: {
            source: "atoms-host",
            type: "storage:response",
            id: candidate.id,
            ok: true,
            result: null,
          },
        });
      },
    };
    const windowStub: RuntimeWindow = {
      parent,
      addEventListener(type, listener) {
        if (type === "message") messageListener = listener;
      },
    };

    runInNewContext(PREVIEW_RUNTIME_SOURCE, {
      window: windowStub,
      console,
      setTimeout,
      clearTimeout,
    });
    const storage = windowStub.atoms?.storage;
    if (!storage) throw new Error("preview runtime did not install window.atoms.storage");

    const reactiveTodos = new Proxy([{ id: "seed-1", text: "写提案", done: false }], {});
    await storage.set("todos", reactiveTodos);

    const setRequest = requests.find((message) => message.op === "set");
    expect(setRequest?.value).toEqual([{ id: "seed-1", text: "写提案", done: false }]);
    expect(() => structuredClone(setRequest)).not.toThrow();
  });
});
