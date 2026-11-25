// A screen's default row density applies until the reader picks one; the pick is one setting everywhere.
import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ColumnDef } from "@tanstack/react-table";
import { beforeEach, describe, expect, it } from "vitest";

import { renderWithProviders } from "../../test/render.js";
import { DataTable } from "./DataTable.js";

interface Row {
  id: number;
  name: string;
}

const columns: ColumnDef<Row>[] = [{ accessorKey: "name", header: "Name" }];
const rows: Row[] = [{ id: 1, name: "Row 1" }];
const DENSITY_KEY = "admin-table-density";

const compactItem = () => screen.getByRole("menuitemcheckbox", { name: "Compact rows" });

beforeEach(() => {
  window.history.replaceState(null, "", "/rows");
});

describe("DataTable default density", () => {
  it("is compact when the screen names none", async () => {
    const user = userEvent.setup();
    renderWithProviders(<DataTable<Row> columns={columns} rows={rows} />);

    await user.click(screen.getByRole("button", { name: "View" }));
    expect(compactItem()).toHaveAttribute("aria-checked", "true");
  });

  it("is the screen's defaultDensity while the reader has no saved choice", async () => {
    const user = userEvent.setup();
    renderWithProviders(<DataTable<Row> columns={columns} rows={rows} defaultDensity="comfortable" />);

    await user.click(screen.getByRole("button", { name: "View" }));
    expect(compactItem()).toHaveAttribute("aria-checked", "false");
  });

  it("yields to the reader's saved choice", async () => {
    window.localStorage.setItem(DENSITY_KEY, JSON.stringify("compact"));
    const user = userEvent.setup();
    renderWithProviders(<DataTable<Row> columns={columns} rows={rows} defaultDensity="comfortable" />);

    await user.click(screen.getByRole("button", { name: "View" }));
    await waitFor(() => expect(compactItem()).toHaveAttribute("aria-checked", "true"));
  });
});
