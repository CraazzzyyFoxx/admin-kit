// A server-mode answer marked `anchored` carries another page than the one asked for; the table moves there.
import { screen, waitFor } from "@testing-library/react";
import type { ColumnDef } from "@tanstack/react-table";
import { describe, expect, it, vi } from "vitest";

import { renderWithProviders } from "../../test/render.js";
import { DataTable } from "./DataTable.js";
import type { PaginatedResponse } from "./types.js";

interface Row {
  id: number;
  name: string;
}

const columns: ColumnDef<Row>[] = [{ accessorKey: "name", header: "Name" }];
const pageOf = (page: number): Row[] =>
  Array.from({ length: 10 }, (_, i) => ({ id: (page - 1) * 10 + i, name: `Row ${(page - 1) * 10 + i}` }));

describe("DataTable anchored server page", () => {
  it("moves to the page the server anchored on and asks for it by number afterwards", async () => {
    // The caller drops its anchor once the anchored page is in, as a screen does from `onPageRowsChange`.
    let anchor = true;
    const queryFn = vi.fn(async (page: number): Promise<PaginatedResponse<Row>> =>
      anchor
        ? { page: 3, per_page: 10, total: 50, results: pageOf(3), anchored: true }
        : { page, per_page: 10, total: 50, results: pageOf(page) }
    );
    renderWithProviders(
      <DataTable<Row>
        queryKey={(page, search, size) => ["anchor", page, search, size, anchor]}
        queryFn={queryFn}
        onPageRowsChange={(_, loaded) => {
          if (loaded.anchored) anchor = false;
        }}
        columns={columns}
        initialPageSize={10}
        urlState={false}
        getRowId={(row) => String(row.id)}
      />
    );

    await waitFor(() => expect(queryFn).toHaveBeenCalledWith(3, "", 10, null, "asc", {}));
    expect(queryFn.mock.calls[0][0]).toBe(1);
    expect(screen.getByRole("cell", { name: "Row 20" })).toBeInTheDocument();
  });
});
