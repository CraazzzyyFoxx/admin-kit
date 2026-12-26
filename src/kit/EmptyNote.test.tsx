import { screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { renderWithProviders } from "../../test/render.js";
import { LoadErrorNote } from "./EmptyNote.js";

describe("LoadErrorNote", () => {
  it("says why, and offers no retry without onRetry", () => {
    renderWithProviders(<LoadErrorNote error={new Error("boom")} />);

    expect(screen.getByRole("alert")).toHaveTextContent("Unable to load this section");
    expect(screen.queryByRole("button")).toBeNull();
    expect(screen.getByRole("alert")).toHaveTextContent("boom");
  });
});
