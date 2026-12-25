"use client";

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";

/** A fitted page's bounds: below 5 the box scrolls instead; 100 is the `per_page` cap most list endpoints set. */
const MIN_FIT_ROWS = 5;
const MAX_FIT_ROWS = 100;
/** A resize settles before the page is refitted: in server mode every new size is a request. */
const REFIT_DELAY_MS = 150;
/** The least box worth scrolling inside; with less room left the page scrolls instead. */
const MIN_BOX = 240;

/** The nearest ancestor that scrolls vertically (an app shell's `main`), `null` when the window does. */
function scrollingAncestor(element: HTMLElement): HTMLElement | null {
  for (let el = element.parentElement; el && el !== document.body && el !== document.documentElement; el = el.parentElement) {
    if (/auto|scroll|overlay/.test(getComputedStyle(el).overflowY)) return el;
  }
  return null;
}

/** The row height the table measured on an earlier visit, `null` when there was none. */
function rememberedHeight(key: string): number | null {
  try {
    return Number(window.localStorage.getItem(key)) || null;
  } catch {
    return null;
  }
}

function rememberHeight(key: string, height: number) {
  try {
    window.localStorage.setItem(key, String(height));
  } catch {
    // Storage full or blocked: the next visit starts from the estimate again.
  }
}

export interface TableScrollBoxOptions {
  /** The box is capped to the viewport; `false` leaves it as tall as its rows (only horizontal scrolling stays). */
  cap: boolean;
  /**
   * The box takes all the height left in the viewport, not only up to it: the
   * card ends at the viewport's bottom however few rows it holds.
   */
  fill: boolean;
  /** The page is fitted to the viewport ("Auto"): `fittedRows` says how many rows the filled box holds. */
  fit: boolean;
  /** Row height to fit by while no body row is rendered (loading, empty) and none is remembered. */
  rowEstimate: number;
  /**
   * localStorage key of the measured row height. Rows taller than the estimate would otherwise be
   * asked for twice on every visit: a page by the estimate, then one by the height they turned out.
   */
  rowHeightKey: string;
  /** The viewport was resized and the fitted row count changed; called in the same batch as the new count. */
  onRefit: (from: number, to: number) => void;
}

/**
 * The table's own scroll box: the element the sticky header and the
 * virtualiser scroll inside, sized to whatever height is left below the card
 * in the viewport so the page itself never scrolls — unless less than
 * `MIN_BOX` is left (a short window), when the box is as tall as its rows and
 * the page scrolls alone.
 *
 * Measured rather than laid out with flex: the box sits under a dozen
 * different screens' headers and tabs, none of which would otherwise have to
 * know about it.
 */
export function useTableScrollBox({
  cap,
  fill,
  fit: fitRows,
  rowEstimate,
  rowHeightKey,
  onRefit
}: TableScrollBoxOptions) {
  // The element is held twice on purpose: the state re-renders the table once
  // the box exists (the virtualiser needs it), while the box is only ever
  // measured and capped through the ref — state values are not for mutating.
  const scrollRef = useRef<HTMLElement | null>(null);
  const [scrollElement, setScrollElement] = useState<HTMLElement | null>(null);
  // The shadcn `Table` wraps the `<table>` in the element that actually scrolls.
  const tableRef = useCallback((table: HTMLTableElement | null) => {
    scrollRef.current = table?.parentElement ?? null;
    setScrollElement(scrollRef.current);
  }, []);
  const cardRef = useRef<HTMLDivElement>(null);
  /** `undefined` until the first fit; `null` when the box has no layout to fit (a DOM without layout). */
  const [fittedRows, setFittedRows] = useState<number | null | undefined>(undefined);
  const fittedRef = useRef<number | null | undefined>(undefined);
  // Whether a fit by real row heights has happened, for the table's whole life: the estimated first
  // fit is replaced by the first measured one (a correction, not a resize), while a later restart
  // of the observer (a density change) is a real change and must not count as startup.
  const measuredRef = useRef(false);
  const [fitMeasured, setFitMeasured] = useState(false);
  const onRefitRef = useRef(onRefit);
  useLayoutEffect(() => {
    onRefitRef.current = onRefit;
  });

  useEffect(() => {
    const card = cardRef.current;
    const scrollBox = scrollRef.current;
    if (!scrollElement || !scrollBox || !card) return;
    /** Read by the pinned columns: their edge line shows only while there is something to scroll under it. */
    const markFit = () =>
      scrollBox.toggleAttribute("data-fits-x", scrollBox.scrollWidth <= scrollBox.clientWidth);
    if (!cap) {
      scrollBox.style.maxHeight = "";
      scrollBox.style.height = "";
      markFit();
      if (typeof ResizeObserver === "undefined") return;
      const observer = new ResizeObserver(markFit);
      observer.observe(scrollBox);
      observer.observe(scrollElement.firstElementChild ?? scrollBox);
      return () => observer.disconnect();
    }
    const candidate = scrollingAncestor(card);
    let frame = 0;
    let timer = 0;
    let settled = false;
    let sawRows = false;
    // The smallest row seen so far, not just on this page: with `table-layout: auto` one more
    // row re-spreads the columns and can make every row taller, so a per-page minimum
    // flips the page size back and forth (18 ↔ 19 rows) forever.
    let lineHeight = Infinity;
    const commit = (rows: number | null, resize = true) => {
      timer = 0;
      const from = fittedRef.current;
      if (from === rows) return;
      fittedRef.current = rows;
      if (resize && typeof from === "number" && typeof rows === "number") onRefitRef.current(from, rows);
      setFittedRows(rows);
    };
    const fit = () => {
      frame = 0;
      // Measure with the box stretched to a full viewport: at any height that
      // fits, the page is no taller than the shell's own minimum (a screen), so
      // the slack under the card reads as "content below" and the box would
      // lock at whatever height it happened to have. Stretched, the page
      // overflows and only real content is left below the card. The browser
      // may clamp the box's scroll offset meanwhile, so it is put back once the
      // cap returns — without that, every row the virtualiser measured threw
      // the user to the top.
      const { scrollTop, scrollLeft } = scrollBox;
      let scroller = candidate;
      let viewport = scroller ? scroller.clientHeight : window.innerHeight;
      scrollBox.style.maxHeight = "none";
      scrollBox.style.height = `${viewport}px`;
      // `overflow-y` computes to `auto` on an `overflow-x` container and on an element with no
      // height limit: only one whose stretched content overflows it is the page's scroller.
      if (scroller && scroller.scrollHeight <= scroller.clientHeight) {
        scroller = null;
        viewport = window.innerHeight;
        scrollBox.style.height = `${viewport}px`;
      }
      const cardRect = card.getBoundingClientRect();
      const chrome = cardRect.height - scrollBox.getBoundingClientRect().height;
      // Card edges and the page's extent in the scrolling container's content coordinates: its own
      // padding below the card counts as content below, like the document's does for the window.
      let cardTop = cardRect.top + window.scrollY;
      let cardBottom = cardRect.bottom + window.scrollY;
      let pageHeight = document.documentElement.scrollHeight;
      if (scroller) {
        const origin = scroller.getBoundingClientRect().top + scroller.clientTop - scroller.scrollTop;
        cardTop = cardRect.top - origin;
        cardBottom = cardRect.bottom - origin;
        pageHeight = scroller.scrollHeight;
      }
      // `scrollHeight` is a whole number, rounded, while the card's edges are fractional (a 20.39px
      // line above it): the padding under the card is taken up to the next pixel and the box down to a
      // whole one, so the page never ends a fraction past its scroller — a second scrollbar in Chrome.
      const below = Math.ceil(Math.max(0, pageHeight - cardBottom));
      const available = Math.floor(viewport - cardTop - chrome - below);
      // A box that small inside a page that has to scroll anyway is two scrollbars for one list:
      // the page takes the rows instead, and a fitted page keeps the size a minimum box would hold.
      const capped = available >= MIN_BOX;
      scrollBox.style.maxHeight = capped ? `${available}px` : "";
      // Filled, the card ends at the viewport's bottom on every page, the last
      // one included, and the remainder under the last row stays inside it.
      scrollBox.style.height = capped && fill ? `${available}px` : "";
      scrollBox.scrollTop = scrollTop;
      scrollBox.scrollLeft = scrollLeft;
      markFit();
      if (!fitRows) return;

      // The shortest body row is the one-line height; taller rows wrap, and a
      // page of them scrolls inside the box like any overflow. The table's last row draws no
      // bottom rule: counted as it stands, it made every page one row too long.
      const rowHeights = Array.from(
        // Its own rows: an opened one may hold a table too.
        scrollBox.querySelectorAll<HTMLElement>(":scope > table > tbody > tr[data-row-id]"),
        (row) => {
          const { height } = row.getBoundingClientRect();
          return height > 0 && !row.nextElementSibling ? height + 1 : height;
        }
      ).filter((rowHeight) => rowHeight > 0);
      // An empty or loading body has nothing to fit by: only the first fit (the
      // first request needs a size) goes by the estimate; later ones wait for rows.
      if (rowHeights.length === 0 && settled) {
        sawRows = false;
        window.clearTimeout(timer);
        timer = 0;
        return;
      }
      const measured = Math.min(lineHeight, ...rowHeights);
      if (measured !== lineHeight) rememberHeight(rowHeightKey, measured);
      lineHeight = measured;
      const rowHeight = Number.isFinite(lineHeight)
        ? lineHeight
        : (rememberedHeight(rowHeightKey) ?? rowEstimate);
      // A failed refresh is told above the rows it left on screen: a page made shorter for that note
      // would be another request, and its own failure would take the rows away.
      const note = card.querySelector(":scope > [data-load-error]")?.getBoundingClientRect().height ?? 0;
      // `clientHeight` leaves out a horizontal scrollbar.
      const space =
        (capped ? scrollBox.clientHeight + note : Math.max(MIN_BOX, available + note)) -
        (scrollBox.querySelector("thead")?.getBoundingClientRect().height ?? 0);
      const rows =
        space > 0
          ? Math.min(MAX_FIT_ROWS, Math.max(MIN_FIT_ROWS, Math.floor((space + 0.5) / rowHeight)))
          : null;
      // Fitted at once on mount and when real rows replace the estimate (the
      // first page arriving); every later change is a resize, and waits for it.
      const immediate = !settled || !sawRows;
      const firstMeasured = rowHeights.length > 0 && !measuredRef.current;
      if (firstMeasured) {
        measuredRef.current = true;
        setFitMeasured(true);
      }
      settled = true;
      sawRows = rowHeights.length > 0;
      window.clearTimeout(timer);
      timer = 0;
      if (rows === fittedRef.current) return;
      if (immediate) commit(rows, !firstMeasured);
      else timer = window.setTimeout(() => commit(rows), REFIT_DELAY_MS);
    };
    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(fit);
    };
    fit();
    window.addEventListener("resize", schedule);
    const observer = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(schedule);
    // The table grows and shrinks with its rows inside a capped box, which the
    // box itself never reports; the card reports toolbar/footer changes.
    // ponytail: headers collapsing above the card on a page that does not
    // overflow are not observed; add an observer on the page container if it shows.
    if (candidate) observer?.observe(candidate);
    observer?.observe(scrollBox.firstElementChild ?? scrollBox);
    observer?.observe(card);
    return () => {
      window.removeEventListener("resize", schedule);
      observer?.disconnect();
      if (frame) cancelAnimationFrame(frame);
      window.clearTimeout(timer);
    };
  }, [scrollElement, cap, fill, fitRows, rowEstimate, rowHeightKey]);

  return { scrollElement, scrollRef, tableRef, cardRef, fittedRows, fitMeasured };
}
