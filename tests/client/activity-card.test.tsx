import { useState } from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { ActivityCard } from "@/components/activity/ActivityCard";
import { AgentMessage } from "@/components/chat/AgentMessage";
import { VersionCard } from "@/components/versions/VersionCard";
import { Composer } from "@/components/chat/Composer";
import type { Version } from "@/lib/contracts/version";

const version: Version = {
  id: "11111111-1111-4111-8111-111111111111",
  projectId: "22222222-2222-4222-8222-222222222222",
  number: 1,
  title: "记账系统",
  summary: "支持新增记录、分类筛选和月度汇总。",
  parentVersionId: null,
  files: {
    "index.html": "<!doctype html><html><body></body></html>",
    "styles.css": "",
    "app.js": "",
  },
  sourceRunId: null,
  createdAt: "2026-12-21T00:00:00.000Z",
};

describe("ActivityCard", () => {
  it("展开后显示真实事件", () => {
    render(
      <ActivityCard
        title="分析需求"
        agent="lead"
        status="completed"
        events={[
          {
            agent: "lead",
            type: "stage_started",
            title: "分析需求",
          },
          {
            agent: "lead",
            type: "stage_completed",
            title: "任务简报已生成",
          },
        ]}
      />
    );

    fireEvent.click(screen.getByRole("button", { name: "展开活动" }));

    expect(screen.getByText("任务简报已生成")).toBeVisible();
  });

  it("没有事件时不显示虚构步骤", () => {
    render(
      <ActivityCard
        title="分析需求"
        agent="lead"
        status="running"
        events={[]}
      />
    );

    expect(screen.getByText("暂无活动记录")).toBeVisible();
    expect(screen.queryByText("读取当前项目")).not.toBeInTheDocument();
  });

  it("失败时显示错误摘要", () => {
    render(
      <ActivityCard
        title="编写代码"
        agent="engineer"
        status="failed"
        events={[]}
        error="模型响应超时，请重试"
      />
    );

    expect(screen.getByText("模型响应超时，请重试")).toBeVisible();
  });
});

describe("VersionCard", () => {
  it("点击预览和继续按钮时调用对应回调", () => {
    const onSelect = vi.fn();
    const onContinue = vi.fn();

    render(
      <VersionCard
        version={version}
        onSelect={onSelect}
        onContinue={onContinue}
      />
    );

    fireEvent.click(screen.getByRole("button", { name: "预览版本" }));
    fireEvent.click(screen.getByRole("button", { name: "从此版本继续" }));

    expect(onSelect).toHaveBeenCalledWith(version.id);
    expect(onContinue).toHaveBeenCalledWith(version.id);
  });

  it("被截断的版本标题和摘要带完整 title", () => {
    render(
      <VersionCard
        version={version}
        onSelect={() => undefined}
        onContinue={() => undefined}
      />
    );

    expect(screen.getByText(version.title)).toHaveAttribute(
      "title",
      version.title
    );
    expect(screen.getByText(version.summary)).toHaveAttribute(
      "title",
      version.summary
    );
  });
});

describe("AgentMessage", () => {
  it("流式输出时显示正在输出标记", () => {
    render(
      <AgentMessage agent="engineer" content="正在生成页面结构" streaming />
    );

    expect(screen.getByText("Engineer")).toBeVisible();
    expect(screen.getByText("正在生成页面结构")).toBeVisible();
    expect(screen.getByText("正在输出")).toBeVisible();
  });
});

describe("Composer", () => {
  function TestComposer({ isRunning }: { isRunning: boolean }) {
    const [value, setValue] = useState("");

    return (
      <Composer
        value={value}
        onChange={setValue}
        onSubmit={() => undefined}
        onStop={() => undefined}
        isRunning={isRunning}
      />
    );
  }

  it("运行中禁用提交并显示停止按钮", () => {
    render(<TestComposer isRunning />);

    expect(screen.getByRole("button", { name: "停止生成" })).toBeVisible();
    expect(screen.getByRole("button", { name: "提交需求" })).toBeDisabled();
  });

  it("按钮只显示图标并通过 title 提供悬停文案", () => {
    render(<TestComposer isRunning />);

    const stopButton = screen.getByRole("button", { name: "停止生成" });
    const submitButton = screen.getByRole("button", { name: "提交需求" });

    expect(stopButton).toHaveAttribute("title", "停止生成");
    expect(stopButton).toHaveTextContent("");
    expect(stopButton).toHaveClass("h-9", "w-9");
    expect(stopButton.querySelector("svg")).toHaveAttribute("width", "18");
    expect(submitButton).toHaveAttribute("title", "提交需求");
    expect(submitButton).toHaveTextContent("");
    expect(submitButton).toHaveClass("h-9", "w-9");
    expect(submitButton.querySelector("svg")).toHaveAttribute("width", "18");
  });

  it("Enter 提交且 Shift+Enter 不提交", () => {
    const onSubmit = vi.fn();

    function TestComposer() {
      const [value, setValue] = useState("");

      return (
        <Composer
          value={value}
          onChange={setValue}
          onSubmit={onSubmit}
          onStop={() => undefined}
          isRunning={false}
        />
      );
    }

    render(<TestComposer />);
    const textarea = screen.getByPlaceholderText("描述你想构建的系统");

    fireEvent.change(textarea, { target: { value: "做一个记账系统" } });
    fireEvent.keyDown(textarea, { key: "Enter", shiftKey: true });
    expect(onSubmit).not.toHaveBeenCalled();

    fireEvent.keyDown(textarea, { key: "Enter" });
    expect(onSubmit).toHaveBeenCalledTimes(1);
  });
});
