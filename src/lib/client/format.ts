import type { RunStatus } from "@/lib/contracts/run";
import { DEFAULT_LOCALE, getMessages } from "@/lib/i18n";
import type { Locale } from "@/lib/i18n/types";

export function agentLabel(
  agent: string,
  locale: Locale = DEFAULT_LOCALE
): string {
  if (agent === "system") {
    return getMessages(locale).common.system;
  }

  const labels: Record<string, string> = {
    lead: "Lead",
    architect: "Architect",
    engineer: "Engineer",
    reviewer: "Reviewer",
  };

  return labels[agent] ?? agent;
}

export function statusLabel(
  status: RunStatus,
  locale: Locale = DEFAULT_LOCALE
): string {
  return getMessages(locale).common.status[status];
}

export function formatDateTime(
  iso: string,
  locale: Locale = DEFAULT_LOCALE
): string {
  const date = new Date(iso);

  if (Number.isNaN(date.getTime())) {
    return iso;
  }

  return new Intl.DateTimeFormat(locale, {
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
}
