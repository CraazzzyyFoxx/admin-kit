// @vitest-environment happy-dom
import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { Button } from "./button.js";

describe("Button", () => {
  it("a loading button is busy, disabled and shows a spinner first", () => {
    render(<Button loading>Save</Button>);
    const button = screen.getByRole("button", { name: "Save" });
    expect(button).toBeDisabled();
    expect(button).toHaveAttribute("aria-busy", "true");
    expect(button.firstElementChild).toHaveAttribute("data-icon", "inline-start");
    expect(button.firstElementChild?.tagName.toLowerCase()).toBe("svg");
  });

  it("an idle button is not busy and has no spinner", () => {
    render(<Button>Save</Button>);
    const button = screen.getByRole("button", { name: "Save" });
    expect(button).toBeEnabled();
    expect(button).not.toHaveAttribute("aria-busy");
    expect(button.querySelector("svg")).toBeNull();
  });

  it("with asChild, loading leaves the child as it is", () => {
    render(
      <Button asChild loading>
        <a href="/x">Open</a>
      </Button>
    );
    const link = screen.getByRole("link", { name: "Open" });
    expect(link).not.toHaveAttribute("aria-busy");
    expect(link.querySelector("svg")).toBeNull();
  });

  it("the warning variant is the tonal warning surface", () => {
    render(<Button variant="warning">Revoke</Button>);
    expect(screen.getByRole("button", { name: "Revoke" }).className).toContain("--color-warning");
  });
});
