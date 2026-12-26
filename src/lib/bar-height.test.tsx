import { act, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { SaveBar } from "../kit/SaveBar.js";

describe("bars at the foot", () => {
  let resize: Array<() => void>;
  const lift = () => document.documentElement.style.getPropertyValue("--admin-bar-h");

  beforeEach(() => {
    resize = [];
    vi.stubGlobal(
      "ResizeObserver",
      class {
        constructor(private readonly onResize: () => void) {}
        observe() {
          resize.push(this.onResize);
        }
        disconnect() {}
      }
    );
    vi.spyOn(HTMLElement.prototype, "offsetHeight", "get").mockReturnValue(58);
  });
  afterEach(() => vi.unstubAllGlobals());

  it("a save bar lifts the toasts by its height and its margin while it is up", () => {
    const bar = (dirty: boolean) => (
      <SaveBar dirty={dirty} summary="3 changes" onDiscard={() => {}} onSave={() => {}} />
    );
    const { rerender } = render(bar(true));
    act(() => resize.forEach((run) => run()));
    expect(screen.getByRole("region")).toBeInTheDocument();
    expect(lift()).toBe("74px");

    rerender(bar(false));
    expect(lift()).toBe("");
  });
});
