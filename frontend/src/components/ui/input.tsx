"use client";

import * as React from "react";
import { Search, X } from "lucide-react";
import { Button } from "./button";
import { cn } from "@/lib/utils";

export interface TextFieldProps extends Omit<
  React.ComponentProps<"input">,
  "size"
> {
  /** Label text */
  label?: string;
  /** Whether the field is required (displays red asterisk *) */
  required?: boolean;
  /** Position of the label: "outside" (top) or "inside" (embedded top row) */
  labelVariant?: "outside" | "inside";
  /** Helper text displayed below the field */
  supportingText?: string;
  /** Error state flag or custom error message text */
  error?: boolean | string;
  /** Explicit error message string */
  errorMessage?: string;
  /** Leading icon / slot (e.g. search icon) */
  startIcon?: React.ReactNode;
  /** Trailing custom action or content */
  endIcon?: React.ReactNode;
  /** Enable quick clear (x) button when input has value */
  clearable?: boolean;
  /** Callback when clear button is clicked */
  onClear?: () => void;
  /** Trailing value with separator and chevron dropdown (matching Figma design system) */
  trailingValue?: string | { label: string; onClick?: () => void };
  /** Input size */
  sizeVariant?: "sm" | "md" | "lg";
  /** "search" adds a search icon, a clear button and the muted search surface */
  variant?: "default" | "search";
}

const TextField = React.forwardRef<HTMLInputElement, TextFieldProps>(
  (
    {
      className,
      label,
      required,
      labelVariant = "outside",
      supportingText,
      error,
      errorMessage: errorMessageProp,
      startIcon,
      endIcon,
      clearable = false,
      onClear,
      trailingValue,
      sizeVariant = "md",
      variant = "default",
      disabled,
      value,
      defaultValue,
      onChange,
      placeholder,
      id: customId,
      ...props
    },
    ref
  ) => {
    const isSearch = variant === "search";
    const leadingIcon =
      startIcon ??
      (isSearch ? <Search aria-hidden="true" className="size-4" /> : null);
    const canClear = clearable || isSearch;
    const generatedId = React.useId();
    const id = customId || generatedId;

    const [internalValue, setInternalValue] = React.useState(
      defaultValue ?? ""
    );

    const isControlled = value !== undefined;
    const currentValue = isControlled ? value : internalValue;
    const hasValue =
      currentValue !== undefined &&
      currentValue !== null &&
      currentValue !== "";

    const isError = Boolean(error || errorMessageProp);
    const errorMessage =
      errorMessageProp || (typeof error === "string" ? error : undefined);
    const description = errorMessage || supportingText;
    const descriptionId = `${id}-description`;
    const describedBy =
      [props["aria-describedby"], description && descriptionId]
        .filter(Boolean)
        .join(" ") || undefined;

    const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
      if (!isControlled) {
        setInternalValue(e.target.value);
      }
      onChange?.(e);
    };

    const handleClear = (e: React.MouseEvent) => {
      e.preventDefault();
      e.stopPropagation();
      if (!isControlled) {
        setInternalValue("");
      }
      onClear?.();
    };

    const sizeClasses = {
      sm:
        labelVariant === "inside"
          ? "min-h-[50px] px-3 py-1.5"
          : "h-9 px-3 py-1.5",
      md:
        labelVariant === "inside"
          ? "min-h-[58px] px-3.5 py-2"
          : "h-11 px-3.5 py-2",
      lg:
        labelVariant === "inside"
          ? "min-h-[66px] px-4 py-2.5"
          : "h-13 px-4 py-2.5",
    };

    return (
      <div className={cn("flex w-full flex-col font-sans", className)}>
        {/* Outside Label */}
        {label && labelVariant === "outside" && (
          <label
            htmlFor={id}
            className={cn(
              "mb-1.5 flex items-center gap-1 text-xs font-medium tracking-tight select-none motion-safe:transition-colors md:text-sm",
              isError
                ? "text-rose-600 dark:text-rose-400"
                : disabled
                  ? "text-neutral-400 dark:text-zinc-600"
                  : "text-foreground"
            )}
          >
            <span>{label}</span>
            {required && (
              <span className="leading-none font-semibold text-rose-500 dark:text-rose-400">
                *
              </span>
            )}
          </label>
        )}

        {/* Main Input Container Box */}
        <div
          className={cn(
            "group/field relative flex w-full items-center rounded-xl border motion-safe:transition-[border-color,box-shadow] motion-safe:duration-200",
            sizeClasses[sizeVariant],
            // Resting state
            !isError &&
              !disabled &&
              "border-neutral-300/90 bg-white shadow-2xs hover:border-neutral-400 dark:border-zinc-800 dark:bg-zinc-900/90 dark:hover:border-zinc-700",
            !isError &&
              !disabled &&
              isSearch &&
              "border-neutral-200 bg-neutral-100/80 dark:bg-zinc-900",
            // Focus state (Brand glow per design system)
            !isError &&
              !disabled &&
              "focus-within:border-brand focus-within:ring-brand/15 dark:focus-within:ring-brand/20 focus-within:ring-3",
            // Error state (Red/Rose tint per design system)
            isError &&
              !disabled &&
              "border-rose-400 bg-rose-50/60 text-rose-950 focus-within:border-rose-500 focus-within:ring-3 focus-within:ring-rose-500/20 dark:border-rose-700/80 dark:bg-rose-950/25 dark:text-rose-100",
            // Disabled state
            disabled &&
              "pointer-events-none cursor-not-allowed border-neutral-200 bg-neutral-100/80 opacity-60 dark:border-zinc-800/60 dark:bg-zinc-900/40"
          )}
        >
          {/* Leading / Prefix Icon */}
          {leadingIcon && (
            <div
              className={cn(
                "mr-2.5 flex shrink-0 items-center justify-center motion-safe:transition-colors",
                isError
                  ? "text-rose-500 dark:text-rose-400"
                  : disabled
                    ? "text-neutral-400 dark:text-zinc-600"
                    : "text-muted-foreground group-focus-within/field:text-brand"
              )}
            >
              {leadingIcon}
            </div>
          )}

          {/* Center Input / Embedded Label Content */}
          <div className="flex min-w-0 flex-1 flex-col justify-center">
            {/* Inside Label (Stacked at top inside box) */}
            {label && labelVariant === "inside" && (
              <label
                htmlFor={id}
                className={cn(
                  "mb-1 flex items-center gap-0.5 text-[11px] leading-none font-medium tracking-tight select-none motion-safe:transition-colors",
                  isError
                    ? "font-semibold text-rose-600 dark:text-rose-400"
                    : disabled
                      ? "text-neutral-400 dark:text-zinc-600"
                      : "text-muted-foreground group-focus-within/field:text-brand"
                )}
              >
                <span>{label}</span>
                {required && (
                  <span className="font-bold text-rose-500 dark:text-rose-400">
                    *
                  </span>
                )}
              </label>
            )}

            {/* Native HTML Input */}
            <input
              ref={ref}
              id={id}
              disabled={disabled}
              required={required}
              value={currentValue}
              onChange={handleChange}
              placeholder={placeholder}
              type={isSearch ? "search" : undefined}
              aria-label={
                isSearch && !label ? placeholder : props["aria-label"]
              }
              className={cn(
                "text-md w-full border-none bg-transparent p-0 font-normal shadow-none outline-none motion-safe:transition-colors",
                // Our clear button replaces the browser's native one.
                "[&::-webkit-search-cancel-button]:appearance-none",
                // Text colors
                isError
                  ? "text-rose-900 placeholder:text-rose-400/80 dark:text-rose-100 dark:placeholder:text-rose-400/60"
                  : disabled
                    ? "text-neutral-400 placeholder:text-neutral-400/60 dark:text-zinc-600 dark:placeholder:text-zinc-600"
                    : "text-foreground placeholder:text-muted-foreground"
              )}
              {...props}
              aria-invalid={isError || props["aria-invalid"]}
              aria-describedby={describedBy}
            />
          </div>

          {/* Suffix Actions & Clear Button Slot */}
          <div className="ml-2 flex shrink-0 items-center gap-1.5">
            {/* Quick Clear (x) Button */}
            {canClear && hasValue && !disabled && (
              <Button
                type="button"
                size="icon-sm"
                variant="ghost"
                onClick={handleClear}
                aria-label="Clear input"
                className="size-7"
              >
                <X aria-hidden="true" className="size-4" />
              </Button>
            )}

            {/* Custom End Icon */}
            {endIcon && !trailingValue && (
              <div
                className={cn(
                  "flex items-center justify-center text-neutral-400 dark:text-zinc-500",
                  isError && "text-rose-500 dark:text-rose-400"
                )}
              >
                {endIcon}
              </div>
            )}

            {/* Trailing Value with Divider & Chevron Down (Figma design system) */}
            {trailingValue && (
              <div className="flex items-center">
                {/* Vertical Divider */}
                <div
                  className={cn(
                    "mx-2.5 h-5 w-px motion-safe:transition-colors",
                    isError
                      ? "bg-rose-300 dark:bg-rose-800"
                      : "bg-neutral-200 dark:bg-zinc-800"
                  )}
                />

                {/* Trailing Value & Chevron */}
                <button
                  type="button"
                  disabled={disabled}
                  onClick={
                    typeof trailingValue === "object"
                      ? trailingValue.onClick
                      : undefined
                  }
                  className={cn(
                    "flex items-center gap-1.5 text-xs font-medium select-none motion-safe:transition-colors md:text-sm",
                    isError
                      ? "text-rose-800 dark:text-rose-300"
                      : disabled
                        ? "text-neutral-400 dark:text-zinc-600"
                        : "text-neutral-700 hover:text-neutral-900 dark:text-zinc-300 dark:hover:text-white"
                  )}
                >
                  <span>
                    {typeof trailingValue === "string"
                      ? trailingValue
                      : trailingValue.label}
                  </span>
                  <svg
                    className={cn(
                      "h-3.5 w-3.5 fill-none stroke-current motion-safe:transition-transform",
                      isError
                        ? "text-rose-600 dark:text-rose-400"
                        : "text-muted-foreground"
                    )}
                    viewBox="0 0 24 24"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <path d="m6 9 6 6 6-6" />
                  </svg>
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Supporting / Helper Text / Error Message */}
        {description && (
          <p
            id={descriptionId}
            className={cn(
              "mt-1.5 text-xs font-normal tracking-tight motion-safe:transition-colors",
              isError
                ? "font-medium text-rose-600 dark:text-rose-400"
                : disabled
                  ? "text-neutral-400 dark:text-zinc-600"
                  : "text-muted-foreground"
            )}
          >
            {description}
          </p>
        )}
      </div>
    );
  }
);

TextField.displayName = "TextField";

/** Primitive standalone Input for backward compatibility with base UI */
const Input = React.forwardRef<HTMLInputElement, React.ComponentProps<"input">>(
  ({ className, type, ...props }, ref) => {
    return (
      <input
        ref={ref}
        type={type}
        className={cn(
          "focus-visible:border-brand focus-visible:ring-brand/15 text-md dark:focus-visible:ring-brand/20 h-10 w-full min-w-0 rounded-xl border border-neutral-300/90 bg-white px-3.5 py-2 text-neutral-900 outline-none placeholder:text-neutral-500 focus-visible:ring-3 disabled:pointer-events-none disabled:cursor-not-allowed disabled:opacity-50 aria-invalid:border-rose-500 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-100 dark:placeholder:text-zinc-400",
          className
        )}
        {...props}
      />
    );
  }
);

Input.displayName = "Input";

/** Multi-line counterpart of Input with the same border, focus and invalid styling. */
const Textarea = React.forwardRef<
  HTMLTextAreaElement,
  React.ComponentProps<"textarea">
>(({ className, ...props }, ref) => (
  <textarea
    ref={ref}
    className={cn(
      "focus-visible:border-brand focus-visible:ring-brand/15 dark:focus-visible:ring-brand/20 w-full min-w-0 rounded-xl border border-neutral-300/90 bg-white px-3.5 py-2.5 text-sm text-neutral-900 outline-none placeholder:text-neutral-500 focus-visible:ring-3 disabled:pointer-events-none disabled:cursor-not-allowed disabled:opacity-50 aria-invalid:border-rose-500 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-100 dark:placeholder:text-zinc-400",
      className
    )}
    {...props}
  />
));

Textarea.displayName = "Textarea";

export { Input, Textarea, TextField };
