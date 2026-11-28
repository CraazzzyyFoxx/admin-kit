"use client";

import { useEffect, useState } from "react";

import { useTranslations } from "../lib/intl.js";
import { cn } from "../lib/utils.js";
import { TONE_TEXT } from "../ui/tone.js";

/**
 * The current time, refreshed every `intervalMs` (`null`: stopped); only the component that calls it re-renders.
 * A stopped clock that starts again reads the time before it paints, not a stale one.
 */
export function useNow(intervalMs: number | null = 1000): Date {
  const [now, setNow] = useState(() => new Date());
  const [lastIntervalMs, setLastIntervalMs] = useState(intervalMs);
  if (lastIntervalMs !== intervalMs) {
    setLastIntervalMs(intervalMs);
    if (lastIntervalMs === null) setNow(new Date());
  }
  useEffect(() => {
    if (intervalMs === null) return;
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

/** Time left until `to` as `m:ss`; "expired" once it has passed, "—" for an invalid date. */
export function Countdown({ to, warnBelowMs = 120_000, className }: Readonly<CountdownProps>) {
  const t = useTranslations("adminKit.countdown");
  const target = new Date(to);
  const targetMs = target.getTime();
  // The target the clock last ran out on: a new `to` starts the clock again.
  const [expiredFor, setExpiredFor] = useState<number | null>(null);
  const invalid = Number.isNaN(targetMs);
  const now = useNow(invalid || expiredFor === targetMs ? null : 1000);
  const left = targetMs - now.getTime();
  const expired = left <= 0;
  useEffect(() => {
    if (expired) setExpiredFor(targetMs);
  }, [expired, targetMs]);

  if (invalid) return <time className={className}>—</time>;
  if (expired) {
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
