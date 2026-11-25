"use client";

import { useCallback, useEffect } from "react";

import { useAdapter } from "../provider.js";

export type QueryParamValue = string | number | boolean | null | undefined;

export interface UseQueryParamsOptions {
  /**
   * `replace` (default) keeps filter churn out of the back-button history;
   * `push` is for navigation the user should be able to step back through.
   */
  mode?: "push" | "replace";
  /**
   * Params reset to their default whenever any *other* param changes — almost
   * always `["page"]`, so narrowing a filter does not strand the user on a page
   * that no longer exists.
   */
  resetOnChange?: string[];
  /**
   * Write the URL with the History API instead of the router. Next syncs
   * `useSearchParams` from a native `pushState`/`replaceState` without a
   * server round trip, so the change lands in the same tick — right for
   * client-only state such as an open inspector row. Leave it off wherever a
   * server component reads `searchParams` and must re-render.
   */
  shallow?: boolean;
}

// The query a write left pending, per pathname, with the rendered query it was built on. A second
// write before the first navigation renders merges onto it instead of the stale rendered snapshot
// (Next drops the first pending navigation when the second starts). It lives only while the
// rendered query is still `from` and a hook instance is mounted on the pathname.
// shortcut: an intermediate navigation committing while a later write is pending loses the later
// base. Next cannot do that (a new transition cancels the superseded one); only browserAdapter on
// very fast edits can. Upgrade to a chain of links if it is ever seen.
// Likewise Back across a hash-only entry (same path and query) keeps the stale pending base: no rendered change to see.
// And a shallow write ignores a pending router write from another writer on the page (it builds from the
// address bar) and can resurrect a param that write removed: do not mix shallow and router writers on one page.
const pending = new Map<string, { from: string; query: string }>();
const mounted = new Map<string, number>();

/** Test only: how many pathnames hold a pending query. */
export const pendingCount = () => pending.size;

/**
 * The single URL-query writer for the public site.
 *
 * Replaces five near-identical hand-rolled versions that each re-implemented
 * "merge these updates into the current query string, dropping empty values",
 * and disagreed on whether to reset the page and whether to push or replace.
 *
 * Passing `null`, `undefined` or `""` deletes the param, so callers never have
 * to branch between `set` and `delete`.
 */
export function useQueryParams({
  mode = "replace",
  resetOnChange = ["page"],
  shallow = false
}: UseQueryParamsOptions = {}) {
  const { useRouter, usePathname, useSearchParams } = useAdapter();
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const rendered = searchParams?.toString() ?? "";

  // The last instance leaving a pathname takes its pending query along, so a later visit never revives it.
  useEffect(() => {
    mounted.set(pathname, (mounted.get(pathname) ?? 0) + 1);
    return () => {
      const left = (mounted.get(pathname) ?? 1) - 1;
      if (left > 0) return void mounted.set(pathname, left);
      mounted.delete(pathname);
      pending.delete(pathname);
    };
  }, [pathname]);

  useEffect(() => {
    if (pending.get(pathname)?.from !== rendered) pending.delete(pathname);
  }, [pathname, rendered]);

  const setParams = useCallback(
    (updates: Record<string, QueryParamValue>) => {
      const last = pending.get(pathname);
      // A shallow write is native history: the address bar is current at once, while
      // `useSearchParams` lags (Next syncs it in a transition) and the pending map is for the router.
      const base = shallow
        ? window.location.search.slice(1)
        : last?.from === rendered
          ? last.query
          : rendered;
      const next = new URLSearchParams(base);

      const touchesNonReset = Object.keys(updates).some((key) => !resetOnChange.includes(key));
      if (touchesNonReset) {
        for (const key of resetOnChange) {
          if (!(key in updates)) next.delete(key);
        }
      }

      for (const [key, value] of Object.entries(updates)) {
        if (value === null || value === undefined || value === "") {
          next.delete(key);
          continue;
        }
        next.set(key, String(value));
      }

      const query = next.toString();
      // A no-op write changes nothing, and browserAdapter re-renders on it with an unchanged snapshot.
      if (!shallow && query !== base) pending.set(pathname, { from: rendered, query });
      const url = query ? `${pathname}?${query}` : pathname;
      if (shallow) {
        if (mode === "push") window.history.pushState(null, "", url);
        else window.history.replaceState(null, "", url);
      } else if (mode === "push") router.push(url);
      else router.replace(url, { scroll: false });
    },
    [mode, pathname, rendered, resetOnChange, router, shallow]
  );

  return { searchParams, setParams };
}
