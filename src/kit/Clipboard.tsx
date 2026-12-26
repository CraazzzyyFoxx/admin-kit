"use client";

import React, { useEffect, useRef, useState } from "react";
import { Check, Copy, Eye, EyeOff } from "lucide-react";
import { type VariantProps } from "class-variance-authority";
import { useTranslations } from "../lib/intl.js";

import { showCard, showLine } from "../lib/toasts.js";
import { Button, type buttonVariants } from "../ui/button.js";
import { cn } from "../lib/utils.js";

/** How long the button shows "Copied". */
const COPIED_MS = 1500;

/**
 * Copies `value`. Without `label` a 24px ghost icon button: the icon turns into a check and a toast
 * says "Copied". With `label` a text button: it says "Copied" itself for a moment (no toast), and a
 * live region announces it. A refused copy is a toast and the button stays as it was.
 */
export function CopyButton({
  value,
  label,
  variant,
  size,
  className
}: Readonly<{
  value: string;
  /** «Copy prompt», turning into «Copied» for 1.5 s. */
  label?: string;
  /** `outline` with a label, `ghost` without. */
  variant?: VariantProps<typeof buttonVariants>["variant"];
  /** `sm` with a label, `icon` without. */
  size?: VariantProps<typeof buttonVariants>["size"];
  className?: string;
}>) {
  const t = useTranslations("adminKit.common");
  const [done, setDone] = useState(false);
  const timer = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(timer.current), []);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(value);
    } catch {
      showCard("error", "copy", () => ({ title: t("copyFailed") }));
      return;
    }
    setDone(true);
    if (!label) showLine("success", t("copied"));
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setDone(false), COPIED_MS);
  };

  return (
    <>
      <Button
        type="button"
        variant={variant ?? (label ? "outline" : "ghost")}
        size={size ?? (label ? "sm" : "icon")}
        aria-label={label ? undefined : t("copy")}
        className={cn(
          !label && size === undefined && "size-6 shrink-0 text-muted-foreground [&_svg]:size-3.5",
          className
        )}
        onClick={(e) => {
          e.stopPropagation();
          void copy();
        }}
      >
        {done ? <Check className="text-success" /> : <Copy />}
        {label ? (done ? t("copied") : label) : null}
      </Button>
      {label ? (
        <span role="status" className="sr-only">
          {done ? t("copied") : null}
        </span>
      ) : null}
    </>
  );
}

/** A credential or payout detail: masked until asked, copyable without revealing. */
export function SecretValue({ value, className }: Readonly<{ value: string; className?: string }>) {
  const t = useTranslations("adminKit.common");
  const [shown, setShown] = useState(false);
  return (
    <span className={cn("inline-flex min-w-0 items-center gap-0.5", className)}>
      <span className="truncate font-mono text-[13px]">
        {shown ? value : "•".repeat(Math.min(Math.max(value.length, 8), 14))}
      </span>
      <Button
        type="button"
        variant="ghost"
        size="icon"
        aria-label={shown ? t("hide") : t("show")}
        aria-pressed={shown}
        className="size-6 shrink-0 text-muted-foreground [&_svg]:size-3.5"
        onClick={() => setShown((s) => !s)}
      >
        {shown ? <EyeOff /> : <Eye />}
      </Button>
      <CopyButton value={value} />
    </span>
  );
}
