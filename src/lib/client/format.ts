import type { RunStatus } from "@/lib/contracts/run";

export function agentLabel(agent: string): string {
  const labels: Record<string, string> = {
    lead: "Lead",
    architect: "Architect",
    engineer: "Engineer",
    reviewer: "Reviewer",
    system: "系统",
  };

  return labels[agent] ?? agent;
}

export function statusLabel(status: RunStatus): string {
  const labels: Record<RunStatus, string> = {
    running: "运行中",
    completed: "已完成",
    failed: "失败",
    interrupted: "已中断",
  };

  return labels[status];
}

export function formatDateTime(iso: string): string {
  const date = new Date(iso);

  if (Number.isNaN(date.getTime())) {
    return iso;
  }

  return new Intl.DateTimeFormat("zh-CN", {
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
}
