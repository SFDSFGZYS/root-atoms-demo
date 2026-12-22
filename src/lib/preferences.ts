import { DEFAULT_LOCALE, isLocale } from "@/lib/i18n";
import type { AppMessages, Locale } from "@/lib/i18n/types";

export { DEFAULT_LOCALE };

export const LOCALE_COOKIE = "mica_locale";
export const THEME_COOKIE = "mica_theme";
export const SIDEBAR_COOKIE = "mica_sidebar_collapsed";

export type Theme = "dark" | "light";
export const DEFAULT_THEME: Theme = "dark";

export interface PreferencesContextValue {
  locale: Locale;
  messages: AppMessages;
  theme: Theme;
  sidebarCollapsed: boolean;
  setLocale(locale: Locale): void;
  toggleLocale(): void;
  setTheme(theme: Theme): void;
  toggleTheme(): void;
  setSidebarCollapsed(collapsed: boolean): void;
  toggleSidebar(): void;
}

export function parseLocaleCookie(value: string | undefined): Locale {
  return isLocale(value) ? value : DEFAULT_LOCALE;
}

export function parseThemeCookie(value: string | undefined): Theme {
  return value === "light" ? "light" : "dark";
}

export function parseSidebarCollapsedCookie(
  value: string | undefined
): boolean {
  return value === "1";
}
