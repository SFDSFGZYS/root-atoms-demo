import { enUS } from "./en-US";
import { zhCN } from "./zh-CN";
import type { AppMessages, Locale } from "./types";

export const LOCALES: readonly Locale[] = ["zh-CN", "en-US"];
export const DEFAULT_LOCALE: Locale = "zh-CN";

const dictionaries: Record<Locale, AppMessages> = {
  "zh-CN": zhCN,
  "en-US": enUS,
};

export function isLocale(value: unknown): value is Locale {
  return typeof value === "string" && LOCALES.includes(value as Locale);
}

export function getMessages(locale: Locale): AppMessages {
  return dictionaries[locale];
}
