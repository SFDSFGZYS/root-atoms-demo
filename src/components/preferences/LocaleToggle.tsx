"use client";

import { Languages } from "lucide-react";
import { usePreferences } from "@/components/providers/PreferencesProvider";
import { IconButton } from "@/components/ui/IconButton";

export function LocaleToggle() {
  const { locale, toggleLocale, messages } = usePreferences();
  const label =
    locale === "zh-CN"
      ? messages.workspace.switchToEnglish
      : messages.workspace.switchToChinese;

  return (
    <IconButton label={label} onClick={toggleLocale}>
      <Languages size={14} />
    </IconButton>
  );
}
