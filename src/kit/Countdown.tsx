"use client";

import { useEffect, useState } from "react";

import { useTranslations } from "../lib/intl.js";
import { cn } from "../lib/utils.js";
import { TONE_TEXT } from "../ui/tone.js";

/** The current time, refreshed every `intervalMs`; only the component that calls it re-renders. */
export function useNow(intervalMs = 1000): Date {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), intervalMs);
    return () => clearInterval(id);
  }, [intervalMs]);
  return now;
}

export interface CountdownProps {
  to: string | Date;
  /** Under this many ms left the text turns warning (default 2 minutes). */
  warnBelowMs?: number;
  className?: string;
}

/** Time left until `to` as `m:ss`; "expired" once it has passed. */
export function Countdown({ to, warnBelowMs = 120_000, className }: Readonly<CountdownProps>) {
  const t = useTranslations("adminKit.countdown");
  const now = useNow();
  const target = new Date(to);
  const left = target.getTime() - now.getTime();

  if (left <= 0) {
    return (
      <time dateTime={target.toISOString()} className={cn(TONE_TEXT.danger, className)}>
        {t("expired")}
      </time>
    );
  }
  const secs = Math.ceil(left / 1000);
  return (
    <time
      dateTime={target.toISOString()}
      className={cn("tabular-nums", left < warnBelowMs && TONE_TEXT.warning, className)}
    >
      {`${Math.floor(secs / 60)}:${String(secs % 60).padStart(2, "0")}`}
    </time>
  );
}
