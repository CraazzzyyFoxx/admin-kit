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

const page = () => new URLSearchParams(window.location.search).get("page");
const refit = (height: number) =>
  act(async () => {
    rowHeight = height;
    window.dispatchEvent(new Event("resize"));
    await new Promise((resolve) => setTimeout(resolve, 250));
  });

beforeEach(() => {
  rowHeight = 0;
  box = 432;
  window.localStorage.clear();
  window.history.replaceState(null, "", "/rows?page=2");
  vi.spyOn(HTMLElement.prototype, "clientHeight", "get").mockImplementation(() => box);
  vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockImplementation(function (this: HTMLElement) {
    const height = this.matches("tr[data-row-id]") ? rowHeight : 0;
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
