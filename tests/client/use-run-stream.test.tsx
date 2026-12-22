import { act, renderHook } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { useRunStream } from "@/hooks/useRunStream";

const projectId = "22222222-2222-4222-8222-222222222222";
const runId = "11111111-1111-4111-8111-111111111111";

function streamResponse(chunks: string[]): Response {
  const encoder = new TextEncoder();

  return new Response(
    new ReadableStream<Uint8Array>({
      start(controller) {
        for (const chunk of chunks) {
          controller.enqueue(encoder.encode(chunk));
        }

        controller.close();
      },
    }),
    {
      status: 200,
      headers: { "content-type": "application/x-ndjson" },
    }
  );
}

describe("useRunStream", () => {
  it("缺少终止 run 事件时提示提前结束并刷新项目", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        streamResponse([
          `{"type":"run","runId":"${runId}","status":"running","stage":"lead"}\n`,
          `{"type":"stage","agent":"lead","status":"started","title":"分析需求"}\n`,
        ])
      )
    );

    const onSettled = vi.fn().mockResolvedValue(undefined);
    const { result } = renderHook(() => useRunStream());

    await act(async () => {
      await result.current.submit({
        projectId,
        prompt: "做一个记账系统。",
        baseVersionId: null,
        onSettled,
      });
    });

    expect(result.current.error).toBe("运行流提前结束");
    expect(result.current.isRunning).toBe(false);
    expect(onSettled).toHaveBeenCalledTimes(1);
    vi.unstubAllGlobals();
  });
});
