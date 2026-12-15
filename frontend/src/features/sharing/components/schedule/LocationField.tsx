"use client";

import { createElement, useId, useState } from "react";
import Script from "next/script";
import { MapPin } from "lucide-react";
import { TextField } from "@/components/ui/input";
import { useTranslation } from "@/core/i18n/i18n.context";

const mapsKey = process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY?.trim();

export function LocationField({
  value,
  onChange,
  disabled,
}: {
  value: string;
  onChange: (location: string) => void;
  disabled: boolean;
}) {
  const { t, locale } = useTranslation();
  const id = useId();
  const [ready, setReady] = useState(false);
  const [manual, setManual] = useState(false);
  const query = value.trim();
  const label = t("sharing.location");
  const placeholder = t("sharing.composer.locationPlaceholder");

  return (
    <div className="min-w-0 space-y-1.5">
      {mapsKey && (
        <Script
          src={`https://maps.googleapis.com/maps/api/js?key=${encodeURIComponent(mapsKey)}&libraries=places&v=weekly`}
          onReady={() => {
            void customElements
              .whenDefined("gmp-place-autocomplete")
              .then(() => {
                // Avoid replacing the input while the user is typing.
                if (document.activeElement?.id !== id) setReady(true);
              });
          }}
          onError={() => setManual(true)}
        />
      )}
      <div className="flex flex-wrap items-center justify-between gap-1 text-xs font-medium md:text-sm">
        <label htmlFor={id}>
          {label}{" "}
          <span aria-hidden="true" className="text-rose-500">
            *
          </span>
        </label>
        <a
          href={
            query
              ? `https://www.google.com/maps/search/?${new URLSearchParams({ api: "1", query })}`
              : "https://www.google.com/maps/"
          }
          target="_blank"
          rel="noopener noreferrer"
          className="text-brand-hover inline-flex items-center gap-1 rounded text-xs hover:underline dark:text-blue-300"
        >
          <MapPin aria-hidden="true" className="size-3.5" /> Google Maps
        </a>
      </div>
      {ready && !manual ? (
        <>
          {createElement("gmp-place-autocomplete", {
            id,
            value,
            disabled,
            placeholder,
            maxlength: 500,
            "aria-label": label,
            "aria-required": true,
            "requested-language": locale,
            "requested-region": "vn",
            className: "block w-full rounded-xl",
            oninput: (event: Event) => {
              const field = event.currentTarget;
              if (
                field &&
                "value" in field &&
                typeof field.value === "string"
              ) {
                onChange(field.value);
              }
            },
            "ongmp-select": (event: {
              placePrediction: { text: { toString(): string } };
            }) => onChange(event.placePrediction.text.toString()),
            "ongmp-error": () => setManual(true),
          })}
          <button
            type="button"
            className="text-muted-foreground text-xs hover:underline"
            onClick={() => setManual(true)}
            disabled={disabled}
          >
            {t("sharing.composer.manualLocation")}
          </button>
        </>
      ) : (
        <TextField
          id={id}
          value={value}
          onChange={(event) => onChange(event.target.value)}
          placeholder={placeholder}
          maxLength={500}
          disabled={disabled}
          required
        />
      )}
    </div>
  );
}
