// Client mode over a failed fetch (`error`/`onRetry`) and over a cursor feed (`feed`).
import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ColumnDef } from "@tanstack/react-table";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { renderWithProviders } from "../../test/render.js";
import { DataTable } from "./DataTable.js";

interface Row {
  id: number;
  name: string;
}

const columns: ColumnDef<Row>[] = [{ accessorKey: "name", header: "Name" }];
const makeRows = (count: number): Row[] =>
  Array.from({ length: count }, (_, i) => ({ id: i, name: `Row ${i}` }));
const makeFeed = (overrides: { isError?: boolean } = {}) => ({
  hasNextPage: true,
  isFetchingNextPage: false,
  fetchNextPage: vi.fn(),
  ...overrides
});

beforeEach(() => {
  window.history.replaceState(null, "", "/rows");
});

describe("DataTable client-mode failure", () => {
  it("says the failure, its message and a retry instead of the empty state", async () => {
    const onRetry = vi.fn();
    const user = userEvent.setup();
    renderWithProviders(
      <DataTable<Row>
        columns={columns}
        rows={[]}
        error={new Error("Server unreachable")}
        onRetry={onRetry}
      />
    );

    const alert = screen.getByRole("alert");
    expect(alert).toHaveTextContent("Unable to load this section");
    expect(alert).toHaveTextContent("Server unreachable");
    expect(screen.queryByText("Nothing here yet.")).toBeNull();

    await user.click(screen.getByRole("button", { name: "Retry" }));
    expect(onRetry).toHaveBeenCalledTimes(1);
  });

  it("keeps the rows already loaded under the note", () => {
    renderWithProviders(
      <DataTable<Row>
        columns={columns}
        rows={makeRows(2)}
        error={new Error("Refetch failed")}
        onRetry={vi.fn()}
      />
    );

    expect(screen.getByRole("alert")).toHaveTextContent("Refetch failed");
    expect(screen.getByText("Row 1")).toBeInTheDocument();
  });

  it("is ignored in server mode", async () => {
    renderWithProviders(
      <DataTable<Row>
        columns={columns}
        initialPageSize={15}
        queryKey={(page) => ["rows", page]}
        queryFn={async () => ({ page: 1, per_page: 15, total: 1, results: makeRows(1) })}
        error={new Error("not mine")}
      />
    );

    expect(await screen.findByText("Row 0")).toBeInTheDocument();
    expect(screen.queryByRole("alert")).toBeNull();
  });
});

describe("DataTable feed", () => {
  it("renders every loaded row whatever `paging` says, with no pager", () => {
    renderWithProviders(
      <DataTable<Row>
        columns={columns}
        rows={makeRows(30)}
        paging="pages"
        initialPageSize={10}
        feed={makeFeed()}
      />
    );

    expect(screen.getByText("Row 29")).toBeInTheDocument();
    expect(screen.queryByText("1–10 of 30")).toBeNull();
    expect(screen.getByText("Showing 30 rows")).toBeInTheDocument();
  });

  it("asks for the next page from its footer", async () => {
    const feed = makeFeed();
    const user = userEvent.setup();
    renderWithProviders(
      <DataTable<Row> columns={columns} rows={makeRows(3)} feed={feed} rowUnit="traces" />
    );

    await user.click(screen.getByRole("button", { name: "Load more traces" }));
    expect(feed.fetchNextPage).toHaveBeenCalledTimes(1);
  });

  it("says a failed next page and retries it from the footer", async () => {
    const feed = makeFeed({ isError: true });
    const user = userEvent.setup();
    renderWithProviders(<DataTable<Row> columns={columns} rows={makeRows(3)} feed={feed} />);

    expect(
      screen.getByText("Unable to load more rows. Check your connection and try again.")
    ).toBeInTheDocument();
    // A failed next page is the footer's to say, not the table's failure note.
    expect(screen.queryByRole("alert")).toBeNull();
    await user.click(screen.getByRole("button", { name: "Try loading rows again" }));
    expect(feed.fetchNextPage).toHaveBeenCalledTimes(1);
  });

  it("puts the footer under the cards on a phone", () => {
    vi.spyOn(window, "matchMedia").mockImplementation(
      (query: string) =>
        ({
          matches: query.includes("max-width"),
          media: query,
          onchange: null,
          addListener: () => {},
          removeListener: () => {},
          addEventListener: () => {},
          removeEventListener: () => {},
          dispatchEvent: () => false
        }) as unknown as MediaQueryList
    );
    renderWithProviders(<DataTable<Row> columns={columns} rows={makeRows(3)} feed={makeFeed()} />);

    expect(screen.queryByRole("table")).toBeNull();
    expect(screen.getByText("Row 2")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Load more rows" })).toBeInTheDocument();
  });

  it("is ignored in server mode: no feed footer, no fetchNextPage", async () => {
    const feed = makeFeed();
    renderWithProviders(
      <DataTable<Row>
        columns={columns}
        initialPageSize={15}
        queryKey={(page) => ["rows", page]}
        queryFn={async () => ({ page: 1, per_page: 15, total: 1, results: makeRows(1) })}
        feed={feed}
      />
    );

    expect(await screen.findByText("Row 0")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Load more rows" })).toBeNull();
    expect(feed.fetchNextPage).not.toHaveBeenCalled();
  });
});
