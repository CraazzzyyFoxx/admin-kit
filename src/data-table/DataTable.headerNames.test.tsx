// Service columns (select, expand) have no header text of their own: each <th> still needs a name.
import { screen } from "@testing-library/react";
import type { ColumnDef } from "@tanstack/react-table";
import { describe, expect, it } from "vitest";
import { renderWithProviders } from "../../test/render.js";
import { DataTable } from "./DataTable.js";

interface Row { id: number; name: string }
const columns: ColumnDef<Row>[] = [{ accessorKey: "name", header: "Name" }];
const rows: Row[] = [{ id: 0, name: "Row 0" }];
const headers = () => screen.getAllByRole("columnheader").filter((th) => th.getAttribute("aria-hidden") !== "true");

describe("DataTable service column headers", () => {
  it("names the select column", () => {
    renderWithProviders(<DataTable<Row> columns={columns} rows={rows} getRowId={(r) => String(r.id)} enableRowSelection={() => true} />);
    expect(headers().every((th) => (th.textContent ?? "").trim() !== "")).toBe(true);
    expect(headers()[0]).toHaveTextContent("Select");
  });

  it("names the expand column", () => {
    renderWithProviders(<DataTable<Row> columns={columns} rows={rows} getRowId={(r) => String(r.id)} renderExpanded={() => <p>x</p>} />);
    expect(headers().every((th) => (th.textContent ?? "").trim() !== "")).toBe(true);
    expect(headers()[0]).toHaveTextContent("Expand");
  });
});
