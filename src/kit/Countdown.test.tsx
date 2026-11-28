import { act, renderHook, screen } from "@testing-library/react";
import { useLayoutEffect } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { renderWithProviders } from "../../test/render.js";
import { TONE_TEXT } from "../ui/tone.js";
import { Countdown, useNow } from "./Countdown.js";

describe("Countdown", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-11-28T05:00:00Z"));
  });
  afterEach(() => vi.useRealTimers());

  it("counts down as m:ss with tabular figures", () => {
    renderWithProviders(<Countdown to="2026-11-28T05:09:40Z" />);
    expect(screen.getByText("9:40")).toHaveClass("tabular-nums");

    act(() => {
      vi.advanceTimersByTime(1000);
    });
    expect(screen.getByText("9:39")).toBeInTheDocument();
  });

  it("warns under two minutes", () => {
    renderWithProviders(<Countdown to={new Date(Date.now() + 90_000)} />);
    expect(screen.getByText("1:30").className).toContain(TONE_TEXT.warning);
  });

  it("says expired once the time is up", () => {
    renderWithProviders(<Countdown to="2026-11-28T04:59:00Z" />);
    expect(screen.getByText("expired").className).toContain(TONE_TEXT.danger);
  });

  it("stops ticking once expired", () => {
    renderWithProviders(<Countdown to="2026-11-28T05:00:02Z" />);
    expect(vi.getTimerCount()).toBe(1);

    act(() => {
      vi.advanceTimersByTime(2000);
    });
    expect(screen.getByText("expired")).toBeInTheDocument();
    expect(vi.getTimerCount()).toBe(0);
  });

  it("shows a dash for an invalid date instead of throwing", () => {
    renderWithProviders(<Countdown to="not a date" />);
    expect(screen.getByText("—")).toBeInTheDocument();
    expect(vi.getTimerCount()).toBe(0);
  });

  it("clears its timer on unmount", () => {
    const { unmount } = renderWithProviders(<Countdown to="2026-11-28T05:09:40Z" />);
    expect(vi.getTimerCount()).toBe(1);

    unmount();
    expect(vi.getTimerCount()).toBe(0);
  });

  it("restarts on a new target with the current time, not a stale one", () => {
    const { rerender } = renderWithProviders(<Countdown to="2026-11-28T05:00:02Z" />);
    act(() => {
      vi.advanceTimersByTime(2000);
    });
    expect(screen.getByText("expired")).toBeInTheDocument();

    vi.setSystemTime(new Date("2026-11-28T06:00:00Z")); // the clock was stopped meanwhile
    rerender(<Countdown to="2026-11-28T06:05:00Z" />);
    expect(screen.getByText("5:00")).toBeInTheDocument();
  });

  it("never renders the stale time when a stopped clock restarts", () => {
    const seen: number[] = [];
    const { rerender } = renderHook(
      ({ ms }: { ms: number | null }) => {
        const now = useNow(ms);
        // Layout effects run on what was committed, before the browser paints it.
        useLayoutEffect(() => {
          seen.push(now.getTime());
        });
        return now;
      },
      { initialProps: { ms: null as number | null } }
    );

    const later = new Date("2026-11-28T06:00:00Z").getTime();
    vi.setSystemTime(later);
    seen.length = 0;
    rerender({ ms: 1000 });

    expect(seen.length).toBeGreaterThan(0);
    expect(seen.every((t) => t === later)).toBe(true);
  });
});
