import type React from "react";
import type { ColumnDef, Row } from "@tanstack/react-table";
import type { LucideIcon } from "lucide-react";

import type { AdminTableFilters } from "./filters.js";
import type { PageHotkeys } from "../ui/data-pagination.js";

/** One page of a server-mode query. Structurally matches the API's paginated envelope. */
export interface PaginatedResponse<T> {
  page: number;
  per_page: number;
  total: number;
  results: T[];
  /**
   * The server answered with another page than the one asked for: the page holding a row the
   * request anchored on (a link to one entry). The table moves to `page`, replacing the history
   * entry, instead of numbering those rows as the asked-for page.
   */
  anchored?: boolean;
}

export type SortDir = "asc" | "desc";

/** `aria-sort` for a sortable header from TanStack's `getIsSorted()`; non-sortable headers omit the attribute. */
export function ariaSortValue(
  direction: "asc" | "desc" | false
): "ascending" | "descending" | "none" {
  if (direction === "asc") return "ascending";
  if (direction === "desc") return "descending";
  return "none";
}

export interface DataTableGroup<TData> {
  key: string;
  /** Sits inside the header's fold button, so plain content only: no link, no control. */
  label: React.ReactNode;
  rows: Row<TData>[];
  /** At the header's far edge, outside the fold button: the group's total, an action for the lot. */
  actions?: React.ReactNode;
}

/**
 * A screen's command over its list — create, sync, upload, open a tool. Never a
 * filter or a way of looking at the rows: those are the `toolbar`'s and the
 * "View" menu's. The table lays commands out itself: outline buttons with the
 * one `primary` last, and on a narrow table the secondary ones fold into the
 * "View" menu while the primary stays as its icon.
 */
export interface TableCommand {
  /** Stable key among the table's commands. */
  id: string;
  label: string;
  /** Required for a `primary` that should shrink to an icon on a narrow table; without one it keeps its label. */
  icon?: LucideIcon;
  /** Omitted for a pure `href` command. */
  onSelect?: () => void;
  href?: string;
  /** The filled button, last in the row. At most one per table. */
  primary?: boolean;
  /** A permission the reader lacks: the command is absent, never disabled (DESIGN §14). */
  hidden?: boolean;
  /** In flight: a spinner stands in for the icon. Whether it can be pressed again is `disabled`'s call. */
  pending?: boolean;
  disabled?: boolean;
  /** Disabled until something else is true, saying what: shown as text beside the command, not only as a tooltip. */
  disabledReason?: string;
}

/** The reader's grouping choice, offered in the table's "View" menu; `groupRows` does the grouping. */
export interface DataTableGroupBy {
  label: string;
  value: string;
  options: { value: string; label: string }[];
  onChange: (value: string) => void;
}

export interface DataTableProps<TData> {
  /**
   * Server mode: one page per request. Mutually exclusive with `rows` — the
   * table pages, sorts and filters on the server and the caller turns the
   * table's state into query params. The key names the list before the page
   * number: a refresh reads again every query that shares that beginning.
   */
  queryKey?: (
    page: number,
    search: string,
    pageSize: number,
    sortField: string | null,
    sortDir: SortDir,
    filters: AdminTableFilters
  ) => readonly unknown[];
  queryFn?: (
    page: number,
    search: string,
    pageSize: number,
    sortField: string | null,
    sortDir: SortDir,
    filters: AdminTableFilters
  ) => Promise<PaginatedResponse<TData>>;

  /** Sort applied until the user picks another, e.g. newest submission first. */
  initialSort?: { field: string; dir: SortDir };

  /**
   * Client mode: every row already in memory, so search, sort, header filters
   * and paging run locally. For pools small enough to fetch whole (a
   * tournament's registrations) this removes a refetch per interaction.
   */
  rows?: TData[];
  /** Client mode only: the caller's own fetch is still in flight. */
  isLoading?: boolean;
  /**
   * Client mode: the caller's fetch failed. The table says so — the error's own message and a
   * retry — under its toolbar instead of its empty state; rows already loaded stay. Server mode
   * ignores it: there the table says its own request's failure the same way.
   */
  error?: unknown;
  /**
   * Reads the rows again: the retry of a failed load and the toolbar's refresh button. Client mode
   * has neither without it. Server mode reads its own list again; pass it there only when the
   * screen shows more of the same data (the counts on its tabs). The refresh icon spins until a
   * returned promise settles.
   */
  onRetry?: () => unknown;

  columns: ColumnDef<TData>[];
  /**
   * Label and placeholder for the built-in search box. Omit it together with
   * a `toolbar` and no search box is rendered: a screen whose server does not
   * search must not offer a field that does nothing.
   */
  searchPlaceholder?: string;
  emptyMessage?: string;
  /**
   * Rows per page. Omit it on a `pages` table to fit the page to the viewport
   * ("Auto" in the rows-per-page list); the phone's card list then gets 15.
   */
  initialPageSize?: number;
  pageSizeOptions?: number[];

  /**
   * `pages` (default) numbers the results. `infinite` grows one batch at a
   * time from a sentinel plus a Load-more button, and `all` renders every row
   * with no footer at all; both are client mode only — server mode would need
   * an accumulating `useInfiniteQuery` contract.
   * `initialPageSize` is the batch size for `pages`/`infinite`, and `?page=`
   * still records how deep the list is, so a reload restores the same depth.
   */
  paging?: "pages" | "infinite" | "all";
  /** Translated plural noun for the rows in the infinite footer; the footer's own "rows" by default. */
  rowUnit?: string;
  /**
   * Client mode over a cursor feed (`useInfiniteQuery`): `rows` holds every page loaded so far,
   * every row is rendered (`paging` is ignored), and a footer where the loaded rows end (inside
   * the scroll box; under the cards on a phone) loads the next page as the reader reaches it.
   * Search and filters narrow only the loaded rows. `isError`: the last next-page fetch failed;
   * the footer says so and its button retries.
   */
  feed?: {
    hasNextPage: boolean;
    isFetchingNextPage: boolean;
    fetchNextPage: () => void;
    isError?: boolean;
  };
  /**
   * Keyboard paging: `[` / `]` turn the page, Shift with them goes to the
   * first / last. On by default, with the reader's on/off switch in the View
   * menu; `false` turns it off for the screen (and drops the switch), an object
   * rebinds keys (`KeyboardEvent.code`, optionally `Shift+`). With two pagers
   * on screen the keys page the table holding focus, and neither otherwise.
   */
  pageHotkeys?: false | Partial<PageHotkeys>;

  /**
   * Vertical alignment of body cells. `middle` (default) centres one-line rows;
   * `top` is for tables whose cells wrap to different heights (role chips next
   * to a single badge), where centring leaves the short cells floating.
   */
  cellAlign?: "top" | "middle";
  /**
   * Row density until the reader picks one in the "View" menu (their pick is one setting for
   * every table, under `admin-table-density`, and always wins). Default `compact`.
   */
  defaultDensity?: "compact" | "comfortable";

  /**
   * Opaque identity of filters the caller owns (chips, scope selects) rather
   * than this table. Changing it resets to page 1: narrowing a filter while on
   * page 4 otherwise lands on a page the new result set does not have.
   */
  filterKey?: string;
  /**
   * Clears those filters; pass it only while one is on. An empty result then says that nothing
   * matches the filters and offers this, instead of `emptyMessage`'s "there is nothing yet".
   */
  onClearFilters?: () => void;

  /**
   * The column-declared filter set (`meta.filter`), which the table applies to
   * the query in server mode and to the rows in client mode, and mirrors into
   * the URL under each spec's own param name.
   *
   * Pass both to let `kit/FilterBar` own the state: the chips write the
   * URL, this reads it. Uncontrolled otherwise — there is no filter control
   * in the header any more, so the only writers left are a deep link, a
   * back/forward, and the empty state's "Clear filters".
   */
  filters?: AdminTableFilters;
  onFiltersChange?: (next: AdminTableFilters) => void;

  /** Stable row identity — required for selection and expansion to survive a refetch. */
  getRowId?: (row: TData) => string;

  /**
   * Adds the leading checkbox column. Returning false makes a row unselectable
   * (its checkbox is not rendered and select-all skips it).
   */
  enableRowSelection?: (row: Row<TData>) => boolean;
  /**
   * The buttons acting on the selected rows. The table shows them in its
   * floating selection bar, with the count (off-page rows included) and a way
   * to clear it; the toolbar never changes with the selection.
   */
  bulkActions?: (selected: TData[], clearSelection: () => void) => React.ReactNode;

  /** Detail panel revealed by the leading chevron. */
  renderExpanded?: (row: Row<TData>) => React.ReactNode;
  /**
   * The rows whose details are open, by `getRowId`. Given, the screen owns the state: the table
   * asks through `onExpandedChange` instead of opening a row itself. Absent, the table keeps it.
   */
  expanded?: Record<string, boolean>;
  /** The next open rows, after a chevron press (on the table and on phone cards). */
  onExpandedChange?: (expanded: Record<string, boolean>) => void;
  /**
   * Scrolls this row into the middle of the view, once per id (or when it first appears on the
   * current page), in a virtualised body too. Null clears it, so the same id can be asked again.
   */
  scrollToRowId?: string | null;
  /** Called once per id, right after the table scrolls to `scrollToRowId`. */
  onScrolledToRow?: (id: string) => void;
  /**
   * The row's name for its chevron: "Expand <name>" instead of the same "Expand details" on every
   * row. Keep it stable (`useCallback`): a new function repaints every row.
   */
  rowLabel?: (row: TData) => string;

  /**
   * Splits the current page into labelled groups, each preceded by a header
   * row. Receives the rows in display order and must return all of them.
   * A header shows its row count and folds its group on click, until reload.
   */
  groupRows?: (rows: Row<TData>[]) => DataTableGroup<TData>[];
  /** Groups start folded: a long grouped list opens as its headers, and the reader unfolds the ones they need. */
  groupsCollapsed?: boolean;
  groupBy?: DataTableGroupBy;

  /**
   * Offers "Columns" in the "View" menu and persists visibility under this
   * localStorage key. Only columns declaring `meta.category` are offered.
   */
  columnsStorageKey?: string;
  /**
   * Where page, search, page size, sort and column filters live. `true` (default): the query
   * string, under `page`, `search`, `per_page`, `sort`, `dir` and each filter's param. A string:
   * the query string under `<prefix>.page` and so on, so two tables on one screen keep apart.
   * `false`: only in the component, and the "View" menu offers no saved views (they are URLs).
   */
  urlState?: boolean | string;

  onRowClick?: (row: Row<TData>) => void;
  onRowDoubleClick?: (row: Row<TData>) => void;
  /** The screen's commands over the list; see `TableCommand`. */
  commands?: TableCommand[];

  /**
   * The screen's `FilterBar`, after the search box. On a narrow table its
   * "+ Filter" turns into an icon beside the search and its chips take a row
   * of their own, only while there are any.
   */
  toolbar?: React.ReactNode;
  /**
   * A row of its own above the toolbar, for what picks the list itself: status
   * tabs too many for the toolbar's row. The screen owns how it overflows
   * (`tabRowRef` in `ui/tabs`).
   */
  toolbarLead?: React.ReactNode;

  /**
   * What the reader must deal with before the rows (four boosters cannot be paid), under the
   * toolbar: inside the card, so the tabs and the search stay where they were when it appears.
   */
  notice?: React.ReactNode;

  /** A line about the whole list — a total, an average — at the table's foot. */
  summary?: React.ReactNode;

  /**
   * Row currently open in the inspector (`?id=`). That row is marked
   * `aria-current="true"` and tinted.
   *
   * NOT `aria-selected`: inside `role="table"` that attribute is not allowed
   * on a row (only `grid`/`treegrid` support it), so it would be an ARIA
   * violation rather than a state announcement. `aria-current` is the
   * "current item in a set" primitive and is valid on any element.
   */
  inspectorId?: string | null;
  /**
   * Server mode: the rows of the page on screen, whenever they change —
   * including a page served from the query cache, where `queryFn` never runs.
   * This is how a screen keeps an inspector in step with the table: reading
   * the rows inside `queryFn` instead goes stale the moment a cached page is
   * shown again, and the open row is then "not on this page". The whole
   * response comes along too, for `total` and any extras the screen reads.
   */
  onPageRowsChange?: (rows: TData[], page: PaginatedResponse<TData>) => void;

  /**
   * Below `md` the table becomes a list of cards. Without this, a card shows
   * the first three visible columns; pass it when those three are the wrong
   * three (F18 ·1).
   */
  renderMobileCard?: (row: Row<TData>) => React.ReactNode;

  /**
   * `false` when the table is the body of a card that already frames it (a
   * hub's `SettingGroup flush`): no border, fill or corners of its own, so it
   * is not a card inside a card.
   */
  framed?: boolean;
  /**
   * `false` for a table that is one section of a page, not the page's list: it is as tall as its
   * rows, with no "Auto" page size (an unset `initialPageSize` means the default) and no filling
   * of the viewport under `paging="all"` or `"infinite"`.
   */
  fillViewport?: boolean;
}
