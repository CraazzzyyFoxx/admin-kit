import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { FilterChip } from "./filter-chip.js";

describe("FilterChip", () => {
  it("an active chip's text and count are the foreground colour, not the hue (contrast on its own wash)", () => {
    render(
      <FilterChip active count={3}>
        Only errors
      </FilterChip>
    );

    const chip = screen.getByRole("button", { name: /Only errors/ });
    expect(chip.className).toContain("text-foreground");
    expect(chip.className).not.toContain("text-[color:var(--tone-hue)]");
    expect(chip.querySelector("[data-slot=filter-chip-count]")?.className).toContain("text-foreground");
  });
});
