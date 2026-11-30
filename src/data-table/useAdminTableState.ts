"use client";

import { useEffect, useRef, useState } from "react";
import type { ColumnDef, SortingState } from "@tanstack/react-table";
import { useDebounce } from "use-debounce";

import type { SortDir } from "./types.js";
import {
  collectFilterSpecs,
  parseFiltersFromParams,
  serializeFilters,
  writeFiltersToParams,
  type AdminTableFilters
} from "./filters.js";
import {
  parsePositiveInt,
  parseSorting,
  serializeSorting,
  writeSorting,
  readScope,
  writeScope
} from "./url-state.js";

export interface AdminTableStateOptions<TData> {
  columns: ColumnDef<TData>[];
  pathname: string;
  /** See `DataTableProps.urlState`. */
  urlState: boolean | string;
  /** `null`: no size until the reader picks one — the table fits its page to the viewport ("Auto"), and `?per_page=` is only written for a pick. */
  initialPageSize: number | null;
  initialSort?: { field: string; dir: SortDir };
  filterKey?: string;
  filters?: AdminTableFilters;
  onFiltersChange?: (next: AdminTableFilters) => void;
  /** localStorage key for the reader's page size on this screen; `?per_page=` wins over it. */
  pageSizeStorageKey?: string;
}

/** The page size the reader last picked on this screen, if any. */
function readStoredPageSize(key: string | undefined): number | undefined {
  if (!key) return undefined;
  try {
    const stored: unknown = JSON.parse(window.localStorage.getItem(key) ?? "null");
    return typeof stored === "number" && Number.isInteger(stored) && stored > 0 ? stored : undefined;
  } catch {
    return undefined;
  }
}

/**
 * Page, search, page size, sort and column filters — the state the URL owns.
 *
 * Every piece of it is mirrored into the query string and restored from it
 * (including back/forward), and every narrowing change resets to page 1.
 */
export function useAdminTableState<TData>({
  columns,
  pathname,
  urlState,
  initialPageSize,
  initialSort,
  filterKey,
  filters: controlledFilters,
  onFiltersChange,
  pageSizeStorageKey
}: AdminTableStateOptions<TData>) {
  const inUrl = urlState !== false;
  const prefix = typeof urlState === "string" ? urlState : "";
  const [searchValue, setSearchValue] = useState("");
  const [debouncedSearchValue] = useDebounce(searchValue, 300);
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState<number | null>(initialPageSize);
  const [sorting, setSorting] = useState<SortingState>(
    initialSort ? [{ id: initialSort.field, desc: initialSort.dir === "desc" }] : []
  );
  const [uncontrolledFilters, setUncontrolledFilters] = useState<AdminTableFilters>({});
  const filters = controlledFilters ?? uncontrolledFilters;
  const setFilters = (next: AdminTableFilters) => {
    if (onFiltersChange) onFiltersChange(next);
    if (controlledFilters === undefined) setUncontrolledFilters(next);
  };
  const filterSpecs = collectFilterSpecs(columns);
  // Held in a ref so the popstate/URL effects can read the current specs
  // without re-subscribing every render: `columns` is a fresh array each time.
  // Written in an effect declared before those, so their first run already
  // sees the specs of the render that mounted them.
  const filterSpecsRef = useRef(filterSpecs);
  useEffect(() => {
    filterSpecsRef.current = filterSpecs;
  });
  const serializedFilters = serializeFilters(filters);
  // Server mode sorts by one column: the backend takes a single `sort_by`.
  const sortField = sorting[0]?.id ?? null;
  const sortDir: SortDir = sorting[0]?.desc ? "desc" : "asc";
  const sortKey = serializeSorting(sorting);
  const previousDebouncedSearchRef = useRef("");
  const previousPageSizeRef = useRef(initialPageSize);
  const previousFilterKeyRef = useRef(filterKey);
  const previousSortRef = useRef("");
  const previousFiltersRef = useRef("");
  const previousUrlStateRef = useRef({
    page: 1,
    search: "",
    pageSize: initialPageSize,
    sortKey: "",
    filters: ""
  });
  /**
   * The filter set the last URL parse asked for, held until state carries it.
   *
   * Filters set from the URL land a render later — and for CONTROLLED filters
   * only once the parent applies them, which a StrictMode remount re-parses in
   * between — so until then the URL-sync effect below would write the stale
   * empty set back over the link that was just opened. That is what silently
   * dropped `?tournament=` (and every other header filter) from every deep
   * link and reload. Only filters get this hold: every other piece of table
   * state lives in this component and is set in the same batch, so it lags by
   * exactly one render and cannot be wedged by a caller.
   */
  const pendingUrlFiltersRef = useRef<string | null>(null);
  /**
   * A URL read ran in this commit's effects: every state value this render holds predates it (the
   * setters land a render later), so the write effect below must not write them back over the URL
   * just read. Cleared by the effect at the end of the pass.
   */
  const urlReadThisPassRef = useRef(false);
  /** The next page change is the table refitting its page, not the reader paging: it replaces the history entry. */
  const replaceHistoryRef = useRef(false);
  const safeCurrentPage = Number.isFinite(currentPage) && currentPage > 0 ? currentPage : 1;
  const safePageSize =
    pageSize !== null && Number.isFinite(pageSize) && pageSize > 0 ? pageSize : initialPageSize;

  /* eslint-disable react-hooks/set-state-in-effect -- Narrowing the result set (a new search, page size, sort, caller filter key or column filter) must land the user back on page 1; the change is only observable once the new value has rendered, so the reset is a follow-up commit by design. */
  useEffect(() => {
    setPageSize(initialPageSize);
    previousPageSizeRef.current = initialPageSize;
  }, [initialPageSize]);

  useEffect(() => {
    // Only a debounced value that is the latest input is a settled search: before that it is the
    // value from before a URL read (or an older keystroke), not a change.
    if (debouncedSearchValue !== searchValue) return;
    if (previousDebouncedSearchRef.current !== debouncedSearchValue) {
      previousDebouncedSearchRef.current = debouncedSearchValue;
      setCurrentPage(1);
    }
  }, [searchValue, debouncedSearchValue]);

  useEffect(() => {
    if (previousPageSizeRef.current !== pageSize) {
      previousPageSizeRef.current = pageSize;
      setCurrentPage(1);
    }
  }, [pageSize]);

  useEffect(() => {
    if (previousFilterKeyRef.current !== filterKey) {
      previousFilterKeyRef.current = filterKey;
      setCurrentPage(1);
    }
  }, [filterKey]);

  useEffect(() => {
    if (previousSortRef.current !== sortKey) {
      previousSortRef.current = sortKey;
      setCurrentPage(1);
    }
  }, [sortKey]);

  useEffect(() => {
    if (previousFiltersRef.current !== serializedFilters) {
      previousFiltersRef.current = serializedFilters;
      setCurrentPage(1);
    }
  }, [serializedFilters]);
  /* eslint-enable react-hooks/set-state-in-effect */

  // Browser back/forward sync
  useEffect(() => {
    const syncStateFromUrl = () => {
      const params = inUrl
        ? readScope(new URLSearchParams(window.location.search), prefix)
        : new URLSearchParams();
      const nextPage = parsePositiveInt(params.get("page"), 1);
      const nextSearch = params.get("search") ?? "";
      const nextPageSize = parsePositiveInt(
        params.get("per_page"),
        readStoredPageSize(pageSizeStorageKey) ?? initialPageSize
      );
      // No `?sort=` yet means the table is still on its default sort, not unsorted.
      const nextSorting = parseSorting(
        params,
        initialSort ? [{ id: initialSort.field, desc: initialSort.dir === "desc" }] : []
      );
      const nextSortKey = serializeSorting(nextSorting);
      const nextFilters = parseFiltersFromParams(filterSpecsRef.current, params);
      const nextSerializedFilters = serializeFilters(nextFilters);

      previousDebouncedSearchRef.current = nextSearch;
      previousPageSizeRef.current = nextPageSize;
      previousSortRef.current = nextSortKey;
      previousFiltersRef.current = nextSerializedFilters;
      previousUrlStateRef.current = {
        page: nextPage,
        search: nextSearch,
        pageSize: nextPageSize,
        sortKey: nextSortKey,
        filters: nextSerializedFilters
      };
      pendingUrlFiltersRef.current = nextSerializedFilters;
      setCurrentPage(nextPage);
      setSearchValue(nextSearch);
      setPageSize(nextPageSize);
      setSorting(nextSorting);
      setFilters(nextFilters);
    };

    syncStateFromUrl();
    urlReadThisPassRef.current = true;
    if (!inUrl) return;
    window.addEventListener("popstate", syncStateFromUrl);
    return () => window.removeEventListener("popstate", syncStateFromUrl);
  }, [initialPageSize, pageSizeStorageKey, inUrl, prefix]);

  // URL sync
  useEffect(() => {
    if (!inUrl || urlReadThisPassRef.current) return;
    if (pendingUrlFiltersRef.current !== null) {
      if (pendingUrlFiltersRef.current !== serializedFilters) return;
      pendingUrlFiltersRef.current = null;
    }
    const replaceHistory = replaceHistoryRef.current;
    replaceHistoryRef.current = false;

    const all = new URLSearchParams(window.location.search);
    const params = readScope(all, prefix);
    const prev = previousUrlStateRef.current;
    // The URL follows a debounced search only once it is the latest input.
    const urlSearch = debouncedSearchValue === searchValue ? debouncedSearchValue : prev.search;
    const searchChanged = prev.search !== urlSearch;
    const pageChanged = prev.page !== safeCurrentPage;
    const pageSizeChanged = prev.pageSize !== safePageSize;
    const sortChanged = prev.sortKey !== sortKey;
    const filtersChanged = prev.filters !== serializedFilters;

    if (!searchChanged && !pageChanged && !pageSizeChanged && !sortChanged && !filtersChanged)
      return;

    const currentSearch = params.get("search") ?? "";
    const currentPageParam = Number.parseInt(params.get("page") ?? "1", 10) || 1;
    const currentPageSizeParam = parsePositiveInt(params.get("per_page"), initialPageSize);
    const currentSortKey = serializeSorting(parseSorting(params, []));
    const currentFilters = serializeFilters(parseFiltersFromParams(filterSpecsRef.current, params));

    if (
      currentSearch === urlSearch &&
      currentPageParam === safeCurrentPage &&
      currentPageSizeParam === safePageSize &&
      currentSortKey === sortKey &&
      currentFilters === serializedFilters
    ) {
      previousUrlStateRef.current = {
        page: safeCurrentPage,
        search: urlSearch,
        pageSize: safePageSize,
        sortKey,
        filters: serializedFilters
      };
      return;
    }

    if (urlSearch) params.set("search", urlSearch);
    else params.delete("search");
    if (safeCurrentPage > 1) params.set("page", String(safeCurrentPage));
    else params.delete("page");
    if (safePageSize !== initialPageSize) params.set("per_page", String(safePageSize));
    else params.delete("per_page");
    writeSorting(params, sorting);
    writeFiltersToParams(filterSpecsRef.current, filters, params);

    const query = writeScope(all, params, prefix).toString();
    const nextUrl = query ? `${pathname}?${query}` : pathname;

    if (replaceHistory || searchChanged || pageSizeChanged || sortChanged || filtersChanged) {
      window.history.replaceState(null, "", nextUrl);
    } else {
      window.history.pushState(null, "", nextUrl);
    }

    previousUrlStateRef.current = {
      page: safeCurrentPage,
      search: urlSearch,
      pageSize: safePageSize,
      sortKey,
      filters: serializedFilters
    };
  }, [
    inUrl,
    prefix,
    safeCurrentPage,
    searchValue,
    debouncedSearchValue,
    initialPageSize,
    safePageSize,
    pathname,
    sorting,
    sortKey,
    filters,
    serializedFilters
  ]);

  useEffect(() => {
    urlReadThisPassRef.current = false;
  });

  /**
   * The fitted page size went from `from` rows to `to` (the viewport was
   * resized): move to the page that holds the first row on screen now.
   */
  const refitPage = (from: number, to: number) => {
    const nextPage = Math.floor(((safeCurrentPage - 1) * from) / to) + 1;
    if (nextPage === safeCurrentPage) return;
    replaceHistoryRef.current = true;
    setCurrentPage(nextPage);
  };

  /** The server placed the rows on another page (`PaginatedResponse.anchored`): go there without a history entry. */
  const movePage = (next: number) => {
    if (next === safeCurrentPage) return;
    replaceHistoryRef.current = true;
    setCurrentPage(next);
  };

  /** The reader's pick: remembered for this screen, unless it is the screen's own default. */
  const choosePageSize = (next: number | null) => {
    setPageSize(next);
    if (!pageSizeStorageKey) return;
    try {
      if (next === initialPageSize) window.localStorage.removeItem(pageSizeStorageKey);
      else window.localStorage.setItem(pageSizeStorageKey, JSON.stringify(next));
    } catch {
      // Storage full or blocked: the pick still applies, only not across visits.
    }
  };

  return {
    searchValue,
    setSearchValue,
    debouncedSearchValue,
    currentPage: safeCurrentPage,
    setCurrentPage,
    pageSize: safePageSize,
    setPageSize,
    choosePageSize,
    refitPage,
    movePage,
    sorting,
    setSorting,
    sortField,
    sortDir,
    filters,
    setFilters,
    serializedFilters
  };
}
