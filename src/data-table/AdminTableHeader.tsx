"use client";

import React from "react";
import { useTranslations } from "../lib/intl.js";
import type { Row, SortingState, Table } from "@tanstack/react-table";

import { TableHead, TableHeader, TableRow } from "../ui/table.js";
import { Checkbox } from "../ui/checkbox.js";
import { cn } from "../lib/utils.js";
import { ADMIN_ACTION_COLUMN_ID } from "./columns.js";
import { AdminTableHead } from "./AdminTableHead.js";
import { renderHeadCell } from "./head-cell.js";
import {
  HEAD_SURFACE_CLASS,
  STICKY_HEAD_CLASS,
  type ColumnLayout
} from "./column-layout.js";
import type { AdminTableDensity } from "./useTablePreferences.js";
import type { ColumnDndModule } from "./ColumnDnd.js";

export interface AdminTableHeaderProps<TData> {
  table: Table<TData>;
  layout: ColumnLayout<TData>;
  density: AdminTableDensity;
  sorting: SortingState;
  isClientMode: boolean;
  hasLeadingColumn: boolean;
  enableRowSelection: boolean;
  /** Rows the select-all checkbox covers — the selectable ones on this page. */
  selectableRows: Row<TData>[];
  /** Resolved reorder chunk, or null while the header is still plain. */
  columnDnd: ColumnDndModule | null;
  onReorder: (activeId: string, overId: string) => void;
  onArmDnd: () => void;
}

/** The sticky header row: select-all, the column headers, and the drag context around them. */
export function AdminTableHeader<TData>({
  table,
  layout,
  density,
  sorting,
  isClientMode,
  hasLeadingColumn,
  enableRowSelection,
  selectableRows,
  columnDnd,
  onReorder,
  onArmDnd
}: Readonly<AdminTableHeaderProps<TData>>) {
  const t = useTranslations("adminKit.dataTable");
  const i18n = (key: string, values?: Record<string, unknown>) => t(key as never, values as never);
  const headCellContext = {
    i18n,
    layout,
    density,
    sorting,
    isClientMode,
    hasLeadingColumn,
    // Plain until the drag chunk lands; `SortableHead` renders the same cell
    // with dnd-kit's bindings on it.
    HeadCell: columnDnd?.SortableHead ?? AdminTableHead
  };

  return (
    <TableHeader className="sticky top-0 z-10" onPointerDown={onArmDnd}>
      <ColumnDndBoundary
        columnDnd={columnDnd}
        columnIds={layout.visibleColumns
          .filter((column) => column.id !== ADMIN_ACTION_COLUMN_ID)
          .map((column) => column.id)}
        onReorder={onReorder}
      >
        {table.getHeaderGroups().map((headerGroup) => (
          <TableRow key={headerGroup.id}>
            {hasLeadingColumn ? (
              <TableHead
                className={cn(
                  "w-10 min-w-10 border-b border-admin pl-4 pr-2 text-left",
                  density === "compact" ? "h-8" : "h-9",
                  layout.stickyLeft.size > 0 ? STICKY_HEAD_CLASS : HEAD_SURFACE_CLASS
                )}
                style={layout.stickyLeft.size > 0 ? { left: 0 } : undefined}
                data-sticky={layout.stickyLeft.size > 0 ? "left" : undefined}
              >
                <span className="sr-only">
                  {t(enableRowSelection ? "selectColumn" : "expandColumn")}
                </span>
                {enableRowSelection ? (
                  <Checkbox
                    checked={
                      selectableRows.length > 0 &&
                      selectableRows.every((row) => row.getIsSelected())
                    }
                    disabled={selectableRows.length === 0}
                    onCheckedChange={(checked) =>
                      selectableRows.forEach((row) => row.toggleSelected(checked === true))
                    }
                    aria-label={t("selectVisibleRows")}
                  />
                ) : null}
              </TableHead>
            ) : null}
            {headerGroup.headers.flatMap((header, index) => [
              ...(index === layout.fillerIndex ? [layout.fillerHead] : []),
              renderHeadCell(header, index, headerGroup.headers.length, headCellContext)
            ])}
            {layout.fillerIndex === headerGroup.headers.length ? layout.fillerHead : null}
          </TableRow>
        ))}
      </ColumnDndBoundary>
    </TableHeader>
  );
}

/**
 * Renders the header rows inside dnd-kit's contexts once the reorder chunk has
 * resolved, and bare until then.
 *
 * The swap remounts the header rows once (React cannot keep a subtree's
 * identity when its ancestor appears). It sits inside `<thead>` so the scroll
 * box and the body — scroll position, virtualised rows, row focus — survive it.
 */
function ColumnDndBoundary({
  columnDnd,
  columnIds,
  onReorder,
  children
}: Readonly<{
  columnDnd: ColumnDndModule | null;
  columnIds: string[];
  onReorder: (activeId: string, overId: string) => void;
  children: React.ReactNode;
}>) {
  if (!columnDnd) return children;

  const { ColumnDndProvider } = columnDnd;
  return (
    <ColumnDndProvider columnIds={columnIds} onReorder={onReorder}>
      {children}
    </ColumnDndProvider>
  );
}
