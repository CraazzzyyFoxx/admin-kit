import type { ReactNode } from "react";
import { CircleCheck, CircleDot, CircleX, Info, TriangleAlert, type LucideIcon } from "lucide-react";

import { TONE_CLASS, type Tone } from "./tone.js";
import { cn } from "../lib/utils.js";

/** The tones a status takes; the kit's `danger` is a spec's "error". */
export type StatusTone = Exclude<Tone, "accent">;

export interface StatusBadgeProps {
  tone: StatusTone;
  children: ReactNode;
  /** Icon in place of the tone's own; `null` for none. */
  icon?: LucideIcon | null;
  className?: string;
  title?: string;
}

const TONE_ICON: Record<StatusTone, LucideIcon> = {
  success: CircleCheck,
  warning: TriangleAlert,
  danger: CircleX,
  info: Info,
  neutral: CircleDot
};

/**
 * The one status badge: tone, icon and text. The icon and the text carry the state, so it is
 * never told by colour alone; the icon is decorative (`aria-hidden`).
 */
export function StatusBadge({ tone, children, icon, className, title }: Readonly<StatusBadgeProps>) {
  const Icon = icon === undefined ? TONE_ICON[tone] : icon;
  return (
    <span
      title={title}
      className={cn(
        "inline-flex h-5 items-center gap-1 rounded-md border px-1.5 text-label font-medium whitespace-nowrap",
        TONE_CLASS[tone],
        className
      )}
    >
      {Icon ? <Icon aria-hidden className="size-3 shrink-0" /> : null}
      {children}
    </span>
  );
}
