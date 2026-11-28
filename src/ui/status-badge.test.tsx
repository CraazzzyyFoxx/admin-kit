import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { StatusBadge } from "./status-badge.js";
import { TONE_HUE } from "./tone.js";

describe("StatusBadge", () => {
  it("shows the text beside an aria-hidden icon", () => {
    const { container } = render(<StatusBadge tone="danger">error</StatusBadge>);
    expect(screen.getByText("error")).toBeTruthy();
    const svg = container.querySelector("svg");
    expect(svg?.getAttribute("aria-hidden")).toBe("true");
    expect(svg?.classList.contains("lucide-circle-x")).toBe(true);
  });

  it("takes the tone's tint and drops the icon when told", () => {
    render(
      <StatusBadge tone="warning" icon={null}>
        slow
      </StatusBadge>
    );
    const badge = screen.getByText("slow");
    expect(badge.className).toContain(TONE_HUE.warning);
    expect(badge.querySelector("svg")).toBeNull();
  });
});
