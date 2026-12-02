"use client";

import { SegmentedControl } from "@/components/ui/segmented-control";
import { useTranslation } from "@/core/i18n/i18n.context";

export function LanguageToggle() {
  const { locale, setLocale } = useTranslation();

  return (
    <SegmentedControl
      label="Language"
      value={locale}
      onValueChange={setLocale}
      options={[
        { value: "en", label: "Switch to English", text: "EN" },
        { value: "vi", label: "Chuyển sang Tiếng Việt", text: "VI" },
      ]}
    />
  );
}
