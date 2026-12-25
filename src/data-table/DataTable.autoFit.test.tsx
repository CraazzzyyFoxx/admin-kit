// Auto page size fits twice at startup: by an estimated row height, then by the measured one when
// the rows arrive. Neither moves a deep link's page; only a later real resize rebases it.
import { act, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ColumnDef } from "@tanstack/react-table";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { renderWithProviders } from "../../test/render.js";
import { DataTable } from "./DataTable.js";

interface Row {
  id: number;
  name: string;
}

const columns: ColumnDef<Row>[] = [{ accessorKey: "name", header: "Name" }];
const makeRows = (count: number): Row[] =>
  Array.from({ length: count }, (_, i) => ({ id: i, name: `Row ${i}` }));

let box = 432; // 12 rows at the compact estimate (36px)
let rowHeight = 0; // body rows have no layout until the test says the rows "arrived"
let noteHeight = 0; // the failed-load note above the rows

const page = () => new URLSearchParams(window.location.search).get("page");
const refit = (height: number) =>
  act(async () => {
    rowHeight = height;
    window.dispatchEvent(new Event("resize"));
    await new Promise((resolve) => setTimeout(resolve, 250));
  });

const { innerHeight } = window;

beforeEach(() => {
  window.innerHeight = innerHeight;
  rowHeight = 0;
  noteHeight = 0;
  box = 432;
  window.localStorage.clear();
  window.history.replaceState(null, "", "/rows?page=2");
  vi.spyOn(HTMLElement.prototype, "clientHeight", "get").mockImplementation(() => box);
  vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockImplementation(function (this: HTMLElement) {
    // The table's last row draws no rule under it.
    const row = this.matches("tr[data-row-id]") && rowHeight > 0 ? rowHeight - (this.nextElementSibling ? 0 : 1) : 0;
    const height = this.matches('[data-load-error], [data-slot="card"]') ? noteHeight : row;
    return { top: 0, bottom: height, height, left: 0, right: 0, width: 0, x: 0, y: 0, toJSON: () => ({}) } as DOMRect;
  });
});

afterEach(() => vi.restoreAllMocks());

const renderTable = (count: number) =>
  renderWithProviders(<DataTable<Row> rows={makeRows(count)} columns={columns} columnsStorageKey="autofit" />);

describe("DataTable Auto page size at startup", () => {
  it.each([
    ["more rows fit (12 → 15)", 28.8],
    ["fewer rows fit (12 → 6)", 72]
  ])("keeps the linked page when %s", async (_name, measured) => {
    renderTable(60);
    await refit(0); // estimated fit
    expect(page()).toBe("2");

    await refit(measured); // the measured fit
    expect(page()).toBe("2");
  });

  it("clamps the linked page to the last one that exists", async () => {
    renderTable(20); // 12 per page: two pages; 25 per page: one
    await refit(0);
    await refit(14.4); // 30 rows fit
    expect(page()).toBeNull();
  });

  it("counts every row with its rule, the last one included", async () => {
    window.history.replaceState(null, "", "/rows");
    box = 1296; // 36 rows of 36px; by the last row's 35px a 37th would seem to fit
    renderTable(60);
    await refit(0);
    await refit(36);
    expect(screen.getByText("1–36 of 60")).toBeInTheDocument();
  });

  it("still rebases on a real resize afterwards", async () => {
    renderTable(60);
    await refit(0);
    await refit(28.8); // settled at 15 per page, page 2
    expect(page()).toBe("2");

    box = 216; // the window shrank: 7 rows fit, and the first visible row (15) is on page 3
    await refit(28.8)
    expect(page()).toBe("3");
  });

  it("shows the last page that exists by the estimate meanwhile, then the linked page once measured", async () => {
    window.history.replaceState(null, "", "/rows?page=3");
    renderTable(20); // 12 per page by the estimate: two pages; 6 per page measured: four
    await refit(0);
    // Provisional: nothing could render on page 3, so the estimate's last page is shown, the link kept.
    expect(screen.getByRole("cell", { name: "Row 19" })).toBeInTheDocument();
    expect(page()).toBe("3");

    await refit(72);
    expect(page()).toBe("3");
    expect(screen.getByRole("cell", { name: "Row 12" })).toBeInTheDocument();
    expect(screen.queryByRole("cell", { name: "Row 18" })).toBeNull();
  });

  it("server mode: the placeholder of the previous size does not clamp the linked page", async () => {
    window.history.replaceState(null, "", "/rows?page=3");
    const all = makeRows(20);
    renderWithProviders(
      <DataTable<Row>
        columns={columns}
        columnsStorageKey="autofit"
        queryKey={(p, search, size) => ["auto-server", p, search, size]}
        queryFn={async (p, _search, size) => {
          await new Promise((resolve) => setTimeout(resolve, 30));
          return { page: p, per_page: size, total: all.length, results: all.slice((p - 1) * size, p * size) };
        }}
      />
    );
    await refit(0);
    await refit(72); // 6 per page measured: page 3 exists, though the 12-per-page placeholder says two pages
    await refit(72);

    expect(page()).toBe("3");
    expect(screen.getByRole("cell", { name: "Row 12" })).toBeInTheDocument();
  });

  it.each([
    ["leaves room for the rows", innerHeight, 72],
    ["leaves less than the least box", 360, 150]
  ])("keeps the page size, and so its rows, when the note of a failed refresh %s", async (_name, viewport, note) => {
    window.history.replaceState(null, "", "/rows");
    window.innerHeight = viewport;
    box = Math.min(box, viewport);
    const all = makeRows(60);
    const sizes = new Set<number>();
    let down = false;
    renderWithProviders(
      <DataTable<Row>
        columns={columns}
        columnsStorageKey="autofit"
        queryKey={(p, search, size) => ["auto-failed", p, search, size]}
        queryFn={async (p, _search, size) => {
          sizes.add(size);
          if (down) throw new Error("Server unreachable");
          return { page: p, per_page: size, total: all.length, results: all.slice((p - 1) * size, p * size) };
        }}
      />
    );
    await refit(0);
    await refit(36);
    const fitted = box / 36;

    down = true;
    await userEvent.click(screen.getByRole("button", { name: "Refresh" }));
    await screen.findByRole("alert");
    noteHeight = note;
    box -= note;
    await refit(36);

    expect([...sizes]).toEqual([fitted]);
    expect(screen.getByRole("cell", { name: "Row 0" })).toBeInTheDocument();
  });

  it("asks for the measured size at once on the next visit", async () => {
    window.history.replaceState(null, "", "/rows");
    const all = makeRows(60);
    const sizes: number[] = [];
    const table = (
      <DataTable<Row>
        columns={columns}
        columnsStorageKey="autofit"
        queryKey={(p, search, size) => ["auto-visits", p, search, size]}
        queryFn={async (p, _search, size) => {
          if (p === 1) sizes.push(size);
          return { page: p, per_page: size, total: all.length, results: all.slice((p - 1) * size, p * size) };
        }}
      />
    );
    const first = renderWithProviders(table);
    await refit(0);
    await refit(72); // 12 rows by the estimate, 6 by their real height
    expect(sizes).toEqual([12, 6]);
    first.unmount();

    rowHeight = 0;
    renderWithProviders(table);
    await refit(0);
    await refit(72);
    expect(sizes).toEqual([12, 6, 6]);
  });

  it("rebases on a density change after startup", async () => {
    window.history.replaceState(null, "", "/rows?page=4");
    renderTable(100);
    await refit(0);
    await refit(36); // measured: 12 per page, page 4 stays
    expect(page()).toBe("4");

    const user = userEvent.setup();
    rowHeight = 48; // comfortable rows: 9 fit; the first visible row (36) is on page 5
    await user.click(screen.getByRole("button", { name: "View" }));
    await user.click(screen.getByRole("menuitemcheckbox", { name: "Compact rows" }));
    await act(() => new Promise((resolve) => setTimeout(resolve, 250)));
    expect(page()).toBe("5");
  });
});
