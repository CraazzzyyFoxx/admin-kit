// What the table says and does around its rows: a failed page, refresh, the first load on a phone,
// the screen's own filters matching nothing, and a click that only ends a text selection.
import { fireEvent, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { QueryClient } from "@tanstack/react-query";
import type { ColumnDef } from "@tanstack/react-table";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { renderWithProviders } from "../../test/render.js";
import { columnMeta } from "./columns.js";
import { DataTable } from "./DataTable.js";
import type { PaginatedResponse } from "./types.js";

interface Row {
  id: number;
  name: string;
}

const columns: ColumnDef<Row>[] = [{ accessorKey: "name", header: "Name" }];
const pageOf = (page: number): PaginatedResponse<Row> => ({
  page,
  per_page: 1,
  total: 3,
  results: [{ id: page, name: `Row ${page}` }]
});

beforeEach(() => {
  window.localStorage.clear();
  window.history.replaceState(null, "", "/rows");
});

afterEach(() => vi.restoreAllMocks());

describe("DataTable server mode", () => {
  it("says a failed page inside the card and reads it again from the note", async () => {
    const queryFn = vi.fn().mockRejectedValueOnce(new Error("Server unreachable")).mockResolvedValue(pageOf(1));
    const user = userEvent.setup();
    renderWithProviders(
      <DataTable<Row>
        columns={columns}
        initialPageSize={1}
        emptyMessage="No rows yet"
        queryKey={(page) => ["rows", page]}
        queryFn={queryFn}
      />
    );

    expect(await screen.findByRole("alert")).toHaveTextContent("Server unreachable");
    expect(screen.queryByText("No rows yet")).toBeNull();

    await user.click(screen.getByRole("button", { name: "Retry" }));
    expect(await screen.findByText("Row 1")).toBeInTheDocument();
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("refreshes the page on screen and the cached ones when they are shown next", async () => {
    const queryFn = vi.fn((page: number) => Promise.resolve(pageOf(page)));
    const calls = (page: number) => queryFn.mock.calls.filter(([asked]) => asked === page).length;
    const user = userEvent.setup();
    renderWithProviders(
      <DataTable<Row>
        columns={columns}
        initialPageSize={1}
        queryKey={(page, search) => ["rows", "list", { archived: false }, page, search]}
        queryFn={queryFn}
      />,
      { queryClient: new QueryClient({ defaultOptions: { queries: { staleTime: Infinity } } }) }
    );
    await screen.findByText("Row 1");
    await waitFor(() => expect(calls(2)).toBe(1)); // the prefetched next page

    await user.click(screen.getByRole("button", { name: "Refresh" }));
    await waitFor(() => expect(calls(1)).toBe(2));
    expect(calls(2)).toBe(1);

    await user.click(screen.getByRole("button", { name: "Next page" }));
    await waitFor(() => expect(calls(2)).toBe(2));
  });

  it("hands refresh over to a screen that reads more than the list, busy until it is done", async () => {
    const { promise, resolve } = Promise.withResolvers<void>();
    const onRetry = vi.fn(() => promise);
    const queryFn = vi.fn(() => Promise.resolve({ ...pageOf(1), total: 1 }));
    const user = userEvent.setup();
    renderWithProviders(
      <DataTable<Row>
        columns={columns}
        initialPageSize={1}
        queryKey={(page) => ["rows", page]}
        queryFn={queryFn}
        onRetry={onRetry}
      />
    );
    await screen.findByText("Row 1");

    const refresh = screen.getByRole("button", { name: "Refresh" });
    await user.click(refresh);
    expect(onRetry).toHaveBeenCalledTimes(1);
    expect(queryFn).toHaveBeenCalledTimes(1);
    expect(refresh).toHaveAttribute("aria-busy", "true");

    resolve();
    await waitFor(() => expect(refresh).not.toHaveAttribute("aria-busy"));
  });
});

describe("DataTable with nothing to show", () => {
  it("does not say so on a phone while the first load is in flight", () => {
    vi.spyOn(window, "matchMedia").mockImplementation(
      (query) =>
        ({
          matches: query.includes("max-width"),
          addEventListener: () => {},
          removeEventListener: () => {}
        }) as unknown as MediaQueryList
    );
    const table = (isLoading: boolean) => (
      <DataTable<Row> columns={columns} rows={[]} isLoading={isLoading} emptyMessage="Everyone is paid" />
    );
    const { rerender } = renderWithProviders(table(true));
    expect(screen.queryByText("Everyone is paid")).toBeNull();

    rerender(table(false));
    expect(screen.getByText("Everyone is paid")).toBeInTheDocument();
  });

  it("names the screen's filters as the reason and clears them", async () => {
    const onClearFilters = vi.fn();
    const user = userEvent.setup();
    renderWithProviders(
      <DataTable<Row>
        columns={columns}
        rows={[]}
        emptyMessage="No banners yet"
        onClearFilters={onClearFilters}
      />
    );

    expect(screen.queryByText("No banners yet")).toBeNull();
    expect(screen.getByText("Nothing matches these filters.")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Clear filters" }));
    expect(onClearFilters).toHaveBeenCalledTimes(1);
  });
});

describe("DataTable CSV export", () => {
  it("writes what a cell shows besides its value into columns of its own", async () => {
    const blob = vi.spyOn(URL, "createObjectURL").mockReturnValue("blob:csv");
    vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => {});
    const user = userEvent.setup();
    renderWithProviders(
      <DataTable<Row>
        columns={[
          {
            accessorKey: "name",
            header: "Name",
            meta: columnMeta<Row>({ csvExtra: { Description: (row) => `About ${row.id}` } })
          },
          { accessorKey: "id", header: "Id" }
        ]}
        rows={[{ id: 1, name: "Row 1" }]}
      />
    );

    await user.click(screen.getByRole("button", { name: "View" }));
    await user.click(await screen.findByRole("menuitem", { name: "Export the current view as CSV" }));
    expect(await (blob.mock.calls[0]?.[0] as Blob).text()).toContain(
      "Name,Description,Id\r\nRow 1,About 1,1"
    );
  });
});

describe("DataTable row click", () => {
  it("does not open a row when the click only ends a text selection", () => {
    const onRowClick = vi.fn();
    renderWithProviders(
      <DataTable<Row> columns={columns} rows={[{ id: 1, name: "Row 1" }]} onRowClick={onRowClick} />
    );
    const cell = screen.getByText("Row 1");

    const selection = vi
      .spyOn(window, "getSelection")
      .mockReturnValue({ isCollapsed: false } as Selection);
    fireEvent.click(cell);
    expect(onRowClick).not.toHaveBeenCalled();

    selection.mockReturnValue({ isCollapsed: true } as Selection);
    fireEvent.click(cell);
    expect(onRowClick).toHaveBeenCalledTimes(1);
  });
});
