// Expanded rows: controlled by the screen, kept across new rows, on phone cards too; scrolled to on demand.
import { act, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ColumnDef } from "@tanstack/react-table";
import { afterEach, describe, expect, it, vi } from "vitest";
import { renderWithProviders } from "../../test/render.js";
import { DataTable } from "./DataTable.js";

interface Row { id: number; name: string }
const columns: ColumnDef<Row>[] = [{ accessorKey: "name", header: "Name" }];
const rows = (n: number): Row[] => Array.from({ length: n }, (_, i) => ({ id: i, name: `Row ${i}` }));
const detail = (row: { original: Row }) => <p>Detail of {row.original.name}</p>;
const phone = () =>
  vi.spyOn(window, "matchMedia").mockImplementation(
    (query: string) => ({ matches: query.includes("max-width"), media: query, onchange: null,
      addListener: () => {}, removeListener: () => {}, addEventListener: () => {},
      removeEventListener: () => {}, dispatchEvent: () => false }) as unknown as MediaQueryList
  );
afterEach(() => vi.restoreAllMocks());

describe("DataTable expanded rows", () => {
  it("opens the rows the screen says", () => {
    renderWithProviders(<DataTable<Row> columns={columns} rows={rows(3)} getRowId={(r) => String(r.id)}
      renderExpanded={detail} expanded={{ "1": true }} />);
    expect(screen.getByText("Detail of Row 1")).toBeInTheDocument();
    expect(screen.queryByText("Detail of Row 0")).toBeNull();
  });

  it("asks the screen instead of opening by itself", async () => {
    const onExpandedChange = vi.fn();
    renderWithProviders(<DataTable<Row> columns={columns} rows={rows(2)} getRowId={(r) => String(r.id)}
      renderExpanded={detail} expanded={{}} onExpandedChange={onExpandedChange} />);
    await userEvent.setup().click(screen.getAllByRole("button", { name: "Expand details" })[0]);
    expect(onExpandedChange).toHaveBeenCalledWith({ "0": true });
    expect(screen.queryByText("Detail of Row 0")).toBeNull();
  });

  it("keeps an open row open when the rows are read again", async () => {
    const { rerender } = renderWithProviders(<DataTable<Row> columns={columns} rows={rows(2)}
      getRowId={(r) => String(r.id)} renderExpanded={detail} />);
    await userEvent.setup().click(screen.getAllByRole("button", { name: "Expand details" })[1]);
    rerender(<DataTable<Row> columns={columns} rows={[...rows(2)]} getRowId={(r) => String(r.id)} renderExpanded={detail} />);
    expect(screen.getByText("Detail of Row 1")).toBeInTheDocument();
  });

  it("shows the detail under a phone card", async () => {
    phone();
    renderWithProviders(<DataTable<Row> columns={columns} rows={rows(2)} getRowId={(r) => String(r.id)} renderExpanded={detail} />);
    expect(screen.queryByRole("table")).toBeNull();
    await userEvent.setup().click(screen.getAllByRole("button", { name: "Expand details" })[0]);
    expect(screen.getByText("Detail of Row 0")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Collapse details" })).toHaveAttribute("aria-expanded", "true");
  });

  it("opens a controlled row on a phone card", () => {
    phone();
    renderWithProviders(<DataTable<Row> columns={columns} rows={rows(2)} getRowId={(r) => String(r.id)}
      renderExpanded={detail} expanded={{ "1": true }} />);
    expect(screen.getByText("Detail of Row 1")).toBeInTheDocument();
  });

  it("scrolls to the row it is told, once", () => {
    const scroll = vi.spyOn(HTMLElement.prototype, "scrollIntoView").mockImplementation(() => {});
    const { rerender } = renderWithProviders(<DataTable<Row> columns={columns} rows={rows(5)}
      getRowId={(r) => String(r.id)} scrollToRowId="3" />);
    expect(scroll).toHaveBeenCalledTimes(1);
    expect((scroll.mock.contexts[0] as HTMLElement).getAttribute("data-row-id")).toBe("3");
    rerender(<DataTable<Row> columns={columns} rows={[...rows(5)]} getRowId={(r) => String(r.id)} scrollToRowId="3" />);
    expect(scroll).toHaveBeenCalledTimes(1);
  });

  it("scrolls to a phone card too", () => {
    phone();
    const scroll = vi.spyOn(HTMLElement.prototype, "scrollIntoView").mockImplementation(() => {});
    renderWithProviders(<DataTable<Row> columns={columns} rows={rows(5)} getRowId={(r) => String(r.id)} scrollToRowId="2" />);
    expect((scroll.mock.contexts[0] as HTMLElement).getAttribute("data-row-id")).toBe("2");
  });

  it("scrolls a virtualised body once its scroll box exists", () => {
    // happy-dom has no layout: the scroll box's `scrollTo` is what the virtualiser reaches for.
    const scrollTo = vi.fn();
    Object.defineProperty(HTMLElement.prototype, "scrollTo", { value: scrollTo, configurable: true });
    renderWithProviders(<DataTable<Row> columns={columns} rows={rows(150)} paging="all" getRowId={(r) => String(r.id)} scrollToRowId="120" />);
    expect(scrollTo).toHaveBeenCalledWith(expect.objectContaining({ behavior: "auto" })); // the virtualiser's scrollToIndex; its first call is the bare `{ top }` of mounting
  });
});
