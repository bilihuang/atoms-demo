import { isUuid } from "@/lib/workspace";
import { errorToResponse, AppError } from "@/lib/server/errors";
import { claimRun } from "@/lib/server/runs";
import { executeRun } from "@/lib/server/run-executor";
import { requireWorkspaceId } from "@/lib/server/workspace";
import { SSE_HEARTBEAT, encodeSseEvent } from "@/lib/sse";
import type { RunEvent } from "@/lib/types";

export const runtime = "nodejs";
export const maxDuration = 300;

/**
 * Claim a queued run and return its event stream. The DB row is claimed before
 * this function returns, so only one tab can execute a queued run.
 */
export async function POST(
  request: Request,
  context: { params: Promise<{ runId: string }> },
): Promise<Response> {
  try {
    const { runId } = await context.params;
    if (!isUuid(runId)) throw new AppError(404, "run-not-found", "生成任务不存在。");
    const workspaceId = await requireWorkspaceId();
    await claimRun({ workspaceId, runId });

    const encoder = new TextEncoder();
    const abortController = new AbortController();
    let closed = false;
    let heartbeat: ReturnType<typeof setInterval> | undefined;

    const onRequestAbort = (): void => abortController.abort();
    if (request.signal.aborted) abortController.abort();
    else request.signal.addEventListener("abort", onRequestAbort, { once: true });

    const stream = new ReadableStream<Uint8Array>({
      start(controller) {
        const enqueue = (text: string): void => {
          if (closed) return;
          try {
            controller.enqueue(encoder.encode(text));
          } catch {
            closed = true;
          }
        };
        const emit = (event: RunEvent): void => enqueue(encodeSseEvent(event));

        heartbeat = setInterval(() => enqueue(SSE_HEARTBEAT), 15_000);

        void executeRun({
          workspaceId,
          runId,
          signal: abortController.signal,
          emit,
        })
          .catch((error: unknown) => {
            console.error("[atoms-demo] stream runner crashed", {
              runId,
              name: error instanceof Error ? error.name : "unknown",
            });
          })
          .finally(() => {
            if (heartbeat) clearInterval(heartbeat);
            request.signal.removeEventListener("abort", onRequestAbort);
            if (!closed) {
              closed = true;
              try {
                controller.close();
              } catch {
                // the client already disconnected
              }
            }
          });
      },
      cancel() {
        if (heartbeat) clearInterval(heartbeat);
        request.signal.removeEventListener("abort", onRequestAbort);
        abortController.abort();
      },
    });

    return new Response(stream, {
      headers: {
        "Content-Type": "text/event-stream; charset=utf-8",
        "Cache-Control": "no-cache, no-transform",
        Connection: "keep-alive",
        "X-Accel-Buffering": "no",
      },
    });
  } catch (error) {
    return errorToResponse(error);
  }
}
