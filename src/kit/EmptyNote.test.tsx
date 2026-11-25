import { screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { renderWithProviders } from "../../test/render.js";
import { LoadErrorNote } from "./EmptyNote.js";

describe("LoadErrorNote", () => {
  it("offers no retry without onRetry and keeps the message unless asked", () => {
    renderWithProviders(<LoadErrorNote error={new Error("boom")} />);

    expect(screen.getByRole("alert")).toHaveTextContent("Unable to load this section");
    expect(screen.queryByRole("button")).toBeNull();
    expect(screen.queryByText("boom")).toBeNull();
  });
});
