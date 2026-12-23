import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type {
  ProjectDetail,
  ProjectSummary,
} from "@/lib/contracts/project";

const iso = "2026-12-22T00:00:00.000Z";
const projectAId = "11111111-1111-4111-8111-111111111111";
const projectBId = "22222222-2222-4222-8222-222222222222";
const runAId = "33333333-3333-4333-8333-333333333333";

const projectASummary: ProjectSummary = {
  id: projectAId,
  name: "项目 A",
  createdAt: iso,
  updatedAt: iso,
  latestVersion: { number: 1, title: "版本一" },
  latestRunStatus: "completed",
};

const projectBSummary: ProjectSummary = {
  id: projectBId,
  name: "项目 B",
  createdAt: iso,
  updatedAt: iso,
  latestVersion: null,
  latestRunStatus: "completed",
};

const projectADetail: ProjectDetail = {
  project: {
    id: projectAId,
    name: "项目 A",
    createdAt: iso,
    updatedAt: iso,
  },
  versions: [],
  runs: [
    {
      id: runAId,
      projectId: projectAId,
      userMessage: "A 的历史消息",
      baseVersionId: null,
      status: "completed",
      currentStage: null,
      errorCode: null,
      errorMessage: null,
      versionId: null,
      createdAt: iso,
      updatedAt: iso,
      completedAt: iso,
      events: [],
    },
  ],
};

function jsonResponse(data: unknown): Promise<Response> {
  return Promise.resolve(Response.json(data));
}

function ndjsonResponse(events: unknown[]): Response {
  const encoder = new TextEncoder();

  return new Response(
    new ReadableStream<Uint8Array>({
      start(controller) {
        for (const event of events) {
          controller.enqueue(encoder.encode(`${JSON.stringify(event)}\n`));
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

describe("工作台即时反馈", () => {
  beforeEach(() => {
    vi.resetModules();
    window.localStorage.clear();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("切换项目时立即切换选中态并在内容区显示加载态", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn((input: RequestInfo | URL, init?: RequestInit) => {
        const url = String(input);

        if (url === "/api/projects" && (!init?.method || init.method === "GET")) {
          return jsonResponse({
            projects: [projectASummary, projectBSummary],
          });
        }

        if (url === `/api/projects/${projectAId}`) {
          return jsonResponse(projectADetail);
        }

        if (url === `/api/projects/${projectBId}`) {
          return new Promise<Response>(() => undefined);
        }

        return Promise.reject(new Error(`未预期请求：${url}`));
      })
    );

    const { default: Home } = await import("@/app/page");
    render(<Home />);

    const projectAButton = (await screen.findByText("项目 A")).closest(
      "button"
    );
    expect(projectAButton).not.toBeNull();
    fireEvent.click(projectAButton!);

    expect(await screen.findByText("A 的历史消息")).toBeVisible();

    const projectBButton = screen.getByText("项目 B").closest("button");
    expect(projectBButton).not.toBeNull();
    fireEvent.click(projectBButton!);

    expect(projectBButton).toHaveAttribute("aria-current", "page");
    expect(screen.getAllByText("项目 B").length).toBeGreaterThanOrEqual(2);
    expect(screen.getAllByText("正在加载项目内容…").length).toBeGreaterThanOrEqual(1);
    expect(screen.queryByText("A 的历史消息")).not.toBeInTheDocument();
  });

  it("新项目提交后立即显示用户消息和运行中状态，不等待项目接口返回", async () => {
    const postProject = new Promise<Response>(() => undefined);

    vi.stubGlobal(
      "fetch",
      vi.fn((input: RequestInfo | URL, init?: RequestInit) => {
        const url = String(input);

        if (url === "/api/projects" && (!init?.method || init.method === "GET")) {
          return jsonResponse({ projects: [] });
        }

        if (url === "/api/projects" && init?.method === "POST") {
          return postProject;
        }

        return Promise.reject(new Error(`未预期请求：${url}`));
      })
    );

    const { default: Home } = await import("@/app/page");
    render(<Home />);

    await screen.findByText("还没有项目。输入一个想法开始构建。");
    const prompt = "做一个可以新增、筛选和统计的记账系统。";
    fireEvent.change(screen.getByLabelText("需求描述"), {
      target: { value: prompt },
    });
    fireEvent.click(screen.getByRole("button", { name: "提交需求" }));

    await waitFor(() => {
      expect(screen.getByText(prompt)).toBeVisible();
    });
    expect(screen.getByText("本次运行")).toBeVisible();
    expect(screen.getByText("运行中")).toBeVisible();
    expect(screen.getByRole("button", { name: "停止生成" })).toBeVisible();
    expect(screen.getByRole("button", { name: "提交需求" })).toBeDisabled();
  });

  it("运行结束后持久化记录替换实时消息，不重复显示同一条输入", async () => {
    const prompt = "做一个可以新增、筛选和统计的记账系统。";
    const completedAt = "2026-12-22T00:01:00.000Z";
    const persistedDetail: ProjectDetail = {
      ...projectADetail,
      runs: [
        {
          id: runAId,
          projectId: projectAId,
          userMessage: prompt,
          baseVersionId: null,
          status: "completed",
          currentStage: null,
          errorCode: null,
          errorMessage: null,
          versionId: null,
          createdAt: completedAt,
          updatedAt: completedAt,
          completedAt,
          events: [
            {
              id: 1,
              runId: runAId,
              sequence: 0,
              agent: "lead",
              type: "message",
              title: "任务简报已生成",
              detail: { content: "Lead 的完整回复" },
              createdAt: completedAt,
            },
          ],
        },
      ],
    };
    let runSubmitted = false;

    vi.stubGlobal(
      "fetch",
      vi.fn((input: RequestInfo | URL, init?: RequestInit) => {
        const url = String(input);

        if (url === "/api/projects" && (!init?.method || init.method === "GET")) {
          return jsonResponse({ projects: [projectASummary] });
        }

        if (url === `/api/projects/${projectAId}/runs` && init?.method === "POST") {
          runSubmitted = true;
          return Promise.resolve(
            ndjsonResponse([
              {
                type: "run",
                runId: runAId,
                status: "running",
                stage: "lead",
              },
              {
                type: "stage",
                agent: "lead",
                status: "started",
                title: "分析需求",
              },
              {
                type: "message",
                agent: "lead",
                content: "Lead 的完整回复",
              },
              {
                type: "run",
                runId: runAId,
                status: "completed",
                stage: null,
              },
            ])
          );
        }

        if (url === `/api/projects/${projectAId}`) {
          return jsonResponse(
            runSubmitted ? persistedDetail : { ...projectADetail, runs: [] }
          );
        }

        return Promise.reject(new Error(`未预期请求：${url}`));
      })
    );

    const { default: Home } = await import("@/app/page");
    render(<Home />);

    const projectButton = (await screen.findByText("项目 A")).closest(
      "button"
    );
    expect(projectButton).not.toBeNull();
    fireEvent.click(projectButton!);
    await screen.findByText("还没有运行记录");

    fireEvent.change(screen.getByLabelText("需求描述"), {
      target: { value: prompt },
    });
    fireEvent.click(screen.getByRole("button", { name: "提交需求" }));

    await screen.findByText("运行记录", {}, { timeout: 3_000 });
    await waitFor(() => {
      expect(screen.getAllByText(prompt)).toHaveLength(1);
      expect(screen.getAllByText("Lead 的完整回复")).toHaveLength(1);
      expect(screen.queryByText("本次运行")).not.toBeInTheDocument();
    });
  });

  it("初始示例只展示可离线运行的记账和小游戏", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn((input: RequestInfo | URL) => {
        const url = String(input);

        if (url === "/api/projects") {
          return jsonResponse({ projects: [] });
        }

        return Promise.reject(new Error(`未预期请求：${url}`));
      })
    );

    const { default: Home } = await import("@/app/page");
    render(<Home />);

    await screen.findByText("还没有项目。输入一个想法开始构建。");

    expect(
      screen.queryByRole("button", { name: /旅行规划系统/ })
    ).not.toBeInTheDocument();
    expect(
      screen.getByRole("button", {
        name: "做一个可以记录收支、分类筛选并查看月度汇总的记账系统。",
      })
    ).toBeVisible();
    expect(
      screen.getByRole("button", {
        name: "做一个可以移动、碰撞和计分的休闲小游戏。",
      })
    ).toBeVisible();
  });
});
