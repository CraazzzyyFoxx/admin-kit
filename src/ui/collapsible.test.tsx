import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";

import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "./collapsible.js";

describe("Collapsible", () => {
  it("opens and closes its content from the trigger", async () => {
    const { container } = render(
      <Collapsible>
        <CollapsibleTrigger>Details</CollapsibleTrigger>
        <CollapsibleContent>Hidden text</CollapsibleContent>
      </Collapsible>
    );
    const root = container.querySelector("[data-slot=collapsible]");
    expect(screen.queryByText("Hidden text")).toBeNull();
    expect(root?.getAttribute("data-state")).toBe("closed");

    await userEvent.setup().click(screen.getByRole("button", { name: "Details" }));
    expect(screen.getByText("Hidden text")).toBeTruthy();
    expect(root?.getAttribute("data-state")).toBe("open");
  });
});
