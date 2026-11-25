// A link or a history entry carrying only `?page=N` (no filter, search or sort) opens on that page and keeps it.
import { act, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ColumnDef } from "@tanstack/react-table";
import { afterEach, beforeEach, describe, expect, it, vi, type MockInstance } from "vitest";

import { renderWithProviders } from "../../test/render.js";
import { DataTable } from "./DataTable.js";

interface Row {
  id: number;
  name: string;
}

const columns: ColumnDef<Row>[] = [
  { accessorKey: "name", header: "Name", meta: { searchValue: (row: Row) => row.name } }
];
const rows: Row[] = Array.from({ length: 60 }, (_, i) => ({ id: i, name: `Row ${i}` }));

const page = () => new URLSearchParams(window.location.search).get("page");
const settle = () => act(() => new Promise((resolve) => setTimeout(resolve, 400)));

const openUrl = (url: string) => {
  window.history.replaceState(null, "", url);
  writes.forEach((spy) => spy.mockClear());
};

const renderTable = () =>
  renderWithProviders(<DataTable<Row> rows={rows} columns={columns} initialPageSize={10} columnsStorageKey="url-page" />);

// Reading the URL must not write it: not even a transient entry without the page the link carried.
let writes: MockInstance<(...args: never[]) => unknown>[];
const written = () => writes.flatMap((spy) => spy.mock.calls.map((call) => String((call as unknown[])[2])));

beforeEach(() => {
  window.localStorage.clear();
  writes = [vi.spyOn(window.history, "pushState"), vi.spyOn(window.history, "replaceState")];
});

afterEach(() => vi.restoreAllMocks());

describe("DataTable page in the URL", () => {
  it("keeps a deep link's ?page= when nothing else is in the URL", async () => {
    openUrl("/links?page=2");
    renderTable();
    await settle();

    expect(written()).toEqual([]);
    expect(page()).toBe("2");
    expect(window.location.pathname).toBe("/links");
    await waitFor(() => expect(screen.getByText("Row 10")).toBeInTheDocument());
  });

  it("applies a history entry's ?page= and keeps it", async () => {
    openUrl("/links");
    renderTable();
    await settle();

    openUrl("/links?page=3&search=Row");
    act(() => {
      window.dispatchEvent(new PopStateEvent("popstate"));
    });
    await settle();

    expect(written()).toEqual([]);
    expect(page()).toBe("3");
    await waitFor(() => expect(screen.getByRole("cell", { name: "Row 20" })).toBeInTheDocument());
  });

  it("keeps a deep link's search and sort beside the page", async () => {
    openUrl("/links?page=2&search=Row&sort=name&per_page=5");
    renderTable();
    await settle();

    expect(written()).toEqual([]);
  });

  it("keeps the hydrated search and page while the reader edits before the debounce settles", async () => {
    openUrl("/links?page=2&search=Row");
    renderWithProviders(
      <DataTable<Row> rows={rows} columns={columns} initialPageSize={10} columnsStorageKey="url-page" searchPlaceholder="Find" />
    );
    await userEvent.setup().type(screen.getByLabelText("Find"), " ");
    await act(() => new Promise((resolve) => setTimeout(resolve, 100)));

    expect(written()).toEqual([]);
    expect(page()).toBe("2");

    await settle(); // settled: a new search narrows, so page 1 and the new search are written
    expect(new URLSearchParams(window.location.search).get("search")).toBe("Row ");
    expect(page()).toBeNull();
  });
});
