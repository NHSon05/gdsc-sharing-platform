"use client";

import { useId, useRef } from "react";
import { ImageIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useTranslation } from "@/core/i18n/i18n.context";
import { clipboardImage } from "../../hooks/use-composer-images";

export function CoverImageField({
  value,
  onImage,
  onRemove,
}: {
  value: string;
  onImage: (file: File) => void;
  onRemove: () => void;
}) {
  const { t } = useTranslation();
  const input = useRef<HTMLInputElement>(null);
  const label = useId();

  return (
    <div className="space-y-2">
      <p id={label} className="text-xs font-semibold">
        {t("sharing.composer.cover")}
      </p>
      <div
        aria-labelledby={label}
        role="group"
        tabIndex={0}
        className="border-input bg-muted/25 focus-within:border-ring rounded-xl border border-dashed p-3"
        onPaste={(event) => {
          const file = clipboardImage(event.clipboardData);
          if (!file) return;
          event.preventDefault();
          onImage(file);
        }}
      >
        {value && (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={value}
            alt={t("sharing.composer.coverPreview")}
            className="mb-3 max-h-44 w-full rounded-lg object-contain"
          />
        )}
        <div className="flex flex-wrap items-center gap-2">
          <input
            ref={input}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            hidden
            onChange={(event) => {
              const file = event.currentTarget.files?.[0];
              event.currentTarget.value = "";
              if (file) onImage(file);
            }}
          />
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={() => input.current?.click()}
          >
            <ImageIcon className="size-4" />
            {t(
              value
                ? "sharing.composer.replaceImage"
                : "sharing.composer.chooseImage"
            )}
          </Button>
          {value && (
            <Button type="button" size="sm" variant="ghost" onClick={onRemove}>
              {t("sharing.composer.removeImage")}
            </Button>
          )}
          <span className="text-muted-foreground text-xs">
            {t("sharing.composer.pasteImage")}
          </span>
        </div>
      </div>
    </div>
  );
}
