import { act, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { renderWithProviders } from "../../test/render.js";
import { TONE_TEXT } from "../ui/tone.js";
import { Countdown } from "./Countdown.js";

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
});
