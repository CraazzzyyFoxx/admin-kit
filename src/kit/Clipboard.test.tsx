import { act, fireEvent, screen } from "@testing-library/react";
import { toast } from "sonner";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { renderWithProviders } from "../../test/render.js";
import { CopyButton } from "./Clipboard.js";

vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

const click = (name: string) =>
  act(async () => {
    fireEvent.click(screen.getByRole("button", { name }));
  });

describe("CopyButton", () => {
  const writeText = vi.fn();

  beforeEach(() => {
    vi.useFakeTimers();
    writeText.mockReset().mockResolvedValue(undefined);
    Object.defineProperty(navigator, "clipboard", { value: { writeText }, configurable: true });
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.clearAllMocks();
  });

  it("a labelled copy says Copied on the button for 1.5 s", async () => {
    renderWithProviders(<CopyButton value="secret" label="Copy prompt" />);
    await click("Copy prompt");
    expect(writeText).toHaveBeenCalledWith("secret");
    expect(screen.getByRole("button", { name: "Copied" })).toBeInTheDocument();
    expect(screen.getByRole("status")).toHaveTextContent("Copied");

    act(() => {
      vi.advanceTimersByTime(1500);
    });
    expect(screen.getByRole("button", { name: "Copy prompt" })).toBeInTheDocument();
    expect(screen.getByRole("status")).toBeEmptyDOMElement();
    expect(toast.success).not.toHaveBeenCalled();
  });

  it("an icon copy keeps its toast", async () => {
    renderWithProviders(<CopyButton value="secret" />);
    await click("Copy");
    expect(toast.success).toHaveBeenCalledWith("Copied", expect.anything());
  });

  it("a refused copy says so and leaves the button as it was", async () => {
    writeText.mockRejectedValue(new Error("denied"));
    renderWithProviders(<CopyButton value="secret" label="Copy prompt" />);
    await click("Copy prompt");
    expect(toast.error).toHaveBeenCalledWith("Could not copy", expect.anything());
    expect(screen.getByRole("button", { name: "Copy prompt" })).toBeInTheDocument();
  });

  it("clears its timer when unmounted mid-copy", async () => {
    const { unmount } = renderWithProviders(<CopyButton value="secret" label="Copy prompt" />);
    await click("Copy prompt");
    expect(vi.getTimerCount()).toBe(1);
    unmount();
    expect(vi.getTimerCount()).toBe(0);
  });
});
