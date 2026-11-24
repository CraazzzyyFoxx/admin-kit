// The table's scroll box is capped to what is left below the card in its nearest scrolling
// container (the window, or an app shell's `main`); `fillViewport={false}` leaves it uncapped.
// Layout is mocked: the card sits 100px down with 90px of chrome around a box that is as tall as
// its inline `height` (1000px unconstrained) and has 48px of padding below it in the page.
import type { ColumnDef } from "@tanstack/react-table";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { renderWithProviders } from "../../test/render.js";
import { DataTable } from "./DataTable.js";

interface Row {
  id: number;
  name: string;
}

const columns: ColumnDef<Row>[] = [{ accessorKey: "name", header: "Name" }];
const rows: Row[] = [{ id: 1, name: "Oblom" }];

const VIEWPORT = 800;
const CARD_TOP = 100;
const CHROME = 90;
const PADDING_BELOW = 48;

const rect = (top: number, height: number) =>
  ({ top, bottom: top + height, height, left: 0, right: 0, width: 0, x: 0, y: top, toJSON: () => ({}) }) as DOMRect;

let scroller: HTMLElement | null = null;

const boxOf = () => document.querySelector("table")!.parentElement!;
const cardOf = () => document.querySelector<HTMLElement>("[data-fitted]")!;
const boxHeight = () => Number.parseFloat(boxOf().style.height) || 1000;
/** The page's extent: the card plus the padding under it. */
const pageHeight = () => Math.max(CARD_TOP + boxHeight() + CHROME + PADDING_BELOW, VIEWPORT);

function mockLayout() {
  vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockImplementation(function (this: HTMLElement) {
    if (this === scroller) return rect(0, VIEWPORT);
    if (this === boxOf()) return rect(CARD_TOP + CHROME / 2, boxHeight());
    if (this === cardOf()) return rect(CARD_TOP, boxHeight() + CHROME);
    return rect(0, 0);
  });
  vi.spyOn(HTMLElement.prototype, "scrollHeight", "get").mockImplementation(function (this: HTMLElement) {
    return this === scroller ? pageHeight() : 0;
  });
  vi.spyOn(HTMLElement.prototype, "clientHeight", "get").mockImplementation(function (this: HTMLElement) {
    return this === scroller ? VIEWPORT : 0;
  });
}

/** `scrolling`: the table renders inside a container that scrolls (an app shell's `main`). */
function renderTable(fillViewport?: boolean, scrolling = false) {
  const container = document.body.appendChild(document.createElement("div"));
  if (scrolling) {
    container.style.overflowY = "auto";
    scroller = container;
  }
  mockLayout();
  return renderWithProviders(
    <DataTable<Row> rows={rows} columns={columns} fillViewport={fillViewport} urlState={false} />,
    { container }
  );
}

beforeEach(() => {
  scroller = null;
  window.innerHeight = VIEWPORT;
  window.localStorage.clear();
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe("DataTable scroll box", () => {
  it("has no vertical cap with fillViewport={false}", () => {
    renderTable(false);
    expect(boxOf().style.maxHeight).toBe("");
    expect(boxOf().style.height).toBe("");
  });

  it("subtracts the padding under the card inside a scrolling ancestor", () => {
    renderTable(undefined, true);
    const height = Number.parseFloat(boxOf().style.maxHeight);
    expect(height).toBe(VIEWPORT - CARD_TOP - CHROME - PADDING_BELOW);
    // The card's bottom plus the padding under it is exactly the scroller's height.
    expect(CARD_TOP + height + CHROME + PADDING_BELOW).toBe(VIEWPORT);
  });

  it("measures against the window without a scrolling ancestor", () => {
    vi.spyOn(document.documentElement, "scrollHeight", "get").mockImplementation(() => pageHeight());
    renderTable();
    expect(Number.parseFloat(boxOf().style.maxHeight)).toBe(VIEWPORT - CARD_TOP - CHROME - PADDING_BELOW);
  });
});
