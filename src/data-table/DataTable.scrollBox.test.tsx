// The table's scroll box is capped to what is left below the card in its nearest scrolling
// container (the window, or an app shell's `main`); `fillViewport={false}` leaves it uncapped.
// Layout is mocked, in the scroller's content coordinates: the card sits 100px down with 90px of
// chrome around a box that is as tall as its inline `height` (1000px unconstrained), and the page
// has 48px of padding below it.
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
const rows = makeRows(1);

const VIEWPORT = 800;
const CARD_TOP = 100;
const CHROME = 90;
const PADDING_BELOW = 48;
const FITTED = VIEWPORT - CARD_TOP - CHROME - PADDING_BELOW;

interface Scroller {
  element: HTMLElement;
  /** Content taller than the container; `false` is an `overflow-y: auto` element that never scrolls. */
  scrolls: boolean;
  top: number;
  clientTop: number;
  scrollTop: number;
}

let scroller: Scroller | null = null;
/** A fraction of a pixel the content above the card adds (a 20.39px line), 0 in most tests. */
let shift = 0;

const rect = (top: number, height: number) =>
  ({ top, bottom: top + height, height, left: 0, right: 0, width: 0, x: 0, y: top, toJSON: () => ({}) }) as DOMRect;

const boxOf = () => document.querySelector("table")!.parentElement!;
const cardOf = () => document.querySelector<HTMLElement>("[data-fitted]");
const boxHeight = () => Number.parseFloat(boxOf().style.height) || 1000;
/** The page's extent: the card plus the padding under it. */
const pageHeight = () => Math.max(CARD_TOP + shift + boxHeight() + CHROME + PADDING_BELOW, VIEWPORT);

function mockLayout() {
  vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockImplementation(function (this: HTMLElement) {
    if (this === scroller?.element) return rect(scroller.top, VIEWPORT);
    // Viewport position of a content-space `y` under the scroller (or the window).
    const at = (y: number) => (scroller ? scroller.top + scroller.clientTop - scroller.scrollTop + y : y);
    if (this === boxOf()) return rect(at(CARD_TOP + shift + CHROME / 2), boxHeight());
    if (this === cardOf()) return rect(at(CARD_TOP + shift), boxHeight() + CHROME);
    return rect(0, 0);
  });
  vi.spyOn(HTMLElement.prototype, "scrollHeight", "get").mockImplementation(function (this: HTMLElement) {
    if (this !== scroller?.element) return 0;
    // a browser reports a whole number of pixels
    return scroller.scrolls ? Math.round(pageHeight()) : VIEWPORT;
  });
  vi.spyOn(HTMLElement.prototype, "clientHeight", "get").mockImplementation(function (this: HTMLElement) {
    return this === scroller?.element ? VIEWPORT : 0;
  });
}

interface RenderOptions {
  fillViewport?: boolean;
  paging?: "all" | "infinite";
  rows?: Row[];
  /** The table renders inside an `overflow-y: auto` container (an app shell's `main`). */
  scroller?: Partial<Omit<Scroller, "element">>;
}

function renderTable({ fillViewport, paging, rows: tableRows = rows, scroller: shell }: RenderOptions = {}) {
  const container = document.body.appendChild(document.createElement("div"));
  if (shell) {
    container.style.overflowY = "auto";
    scroller = { element: container, scrolls: true, top: 0, clientTop: 0, scrollTop: 0, ...shell };
    Object.defineProperty(container, "clientTop", { get: () => scroller!.clientTop });
    Object.defineProperty(container, "scrollTop", { get: () => scroller!.scrollTop });
  }
  mockLayout();
  return renderWithProviders(
    <DataTable<Row>
      rows={tableRows}
      columns={columns}
      fillViewport={fillViewport}
      paging={paging}
      urlState={false}
    />,
    { container }
  );
}

/** Records the `root` of every observer the infinite footer creates. */
function stubIntersectionObserver() {
  const roots: (Element | Document | null)[] = [];
  class FakeObserver {
    constructor(_callback: IntersectionObserverCallback, options?: IntersectionObserverInit) {
      roots.push(options?.root ?? null);
    }
    observe() {}
    disconnect() {}
  }
  vi.stubGlobal("IntersectionObserver", FakeObserver);
  return roots;
}

beforeEach(() => {
  scroller = null;
  shift = 0;
  window.innerHeight = VIEWPORT;
  window.localStorage.clear();
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe("DataTable scroll box", () => {
  it("has no vertical cap with fillViewport={false}", () => {
    renderTable({ fillViewport: false });
    expect(boxOf().style.maxHeight).toBe("");
    expect(boxOf().style.height).toBe("");
  });

  it("subtracts the padding under the card inside a scrolling ancestor", () => {
    renderTable({ scroller: {} });
    const height = Number.parseFloat(boxOf().style.maxHeight);
    expect(height).toBe(FITTED);
    // The card's bottom plus the padding under it is exactly the scroller's height.
    expect(CARD_TOP + height + CHROME + PADDING_BELOW).toBe(VIEWPORT);
  });

  it.each([0.39, 0.61])("keeps a page %spx off the pixel grid inside its scroller", (fraction) => {
    shift = fraction;
    renderTable({ scroller: {} });
    const height = Number.parseFloat(boxOf().style.maxHeight);
    expect(Number.isInteger(height)).toBe(true);
    // Not a fraction past the scroller: that fraction is a second scrollbar in Chrome.
    expect(CARD_TOP + shift + height + CHROME + PADDING_BELOW).toBeLessThanOrEqual(VIEWPORT);
    expect(height).toBeGreaterThanOrEqual(FITTED - 2);
  });

  it("leaves the box uncapped when less than a minimum box is left, so only the page scrolls", () => {
    // 800 - 600 - 90 - 48 = 62px left under the card
    shift = 500;
    renderTable({ scroller: {} });
    expect(boxOf().style.maxHeight).toBe("");
    expect(boxOf().style.height).toBe("");
  });

  it("measures in content coordinates of a scrolled, bordered ancestor", () => {
    renderTable({ scroller: { top: 10, clientTop: 2, scrollTop: 200 } });
    expect(Number.parseFloat(boxOf().style.maxHeight)).toBe(FITTED);
  });

  it("measures against the window without a scrolling ancestor", () => {
    vi.spyOn(document.documentElement, "scrollHeight", "get").mockImplementation(() => pageHeight());
    renderTable();
    expect(Number.parseFloat(boxOf().style.maxHeight)).toBe(FITTED);
  });

  it("ignores an overflow-y ancestor that never scrolls", () => {
    vi.spyOn(document.documentElement, "scrollHeight", "get").mockImplementation(() => pageHeight());
    renderTable({ scroller: { scrolls: false } });
    expect(Number.parseFloat(boxOf().style.maxHeight)).toBe(FITTED);
  });
});

describe("DataTable without fillViewport", () => {
  it("renders every row of a long page instead of virtualising", () => {
    renderTable({ fillViewport: false, paging: "all", rows: makeRows(150) });
    expect(document.querySelectorAll("tbody > tr[data-row-id]")).toHaveLength(150);
  });

  it("watches the page, not the box, for the end of an infinite list", () => {
    const roots = stubIntersectionObserver();

    renderTable({ fillViewport: false, paging: "infinite", rows: makeRows(500) });
    expect(roots.length).toBeGreaterThan(0);
    expect(roots.every((root) => root === null)).toBe(true);
  });

  it("keeps the box as the root of a filled infinite list", () => {
    const roots = stubIntersectionObserver();

    renderTable({ paging: "infinite", rows: makeRows(500) });
    expect(roots.at(-1)).toBe(boxOf());
  });
});
