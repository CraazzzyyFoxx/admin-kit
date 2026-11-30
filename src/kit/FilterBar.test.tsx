import { describe, expect, it, vi } from "vitest";
import { fireEvent, screen } from "@testing-library/react";

import { renderWithProviders } from "../../test/render.js";
import { TableToolbarContext } from "../data-table/toolbar-context.js";
import { FilterBar } from "./FilterBar.js";
import type { FilterDef, FilterState } from "./useFilters.js";

const defs: FilterDef[] = [
  {
    key: "stand",
    label: "Stand",
    kind: "single",
    options: [
      { value: "dev", label: "dev" },
      { value: "prod", label: "prod" }
    ],
    inline: { allLabel: "all", showLabel: true }
  }
];

const stateOf = (values: FilterState["values"]): FilterState => ({
  values,
  set: vi.fn(),
  setMany: vi.fn(),
  clear: vi.fn(),
  toTableFilters: () => ({}),
  filterKey: ""
});

describe("FilterBar inline filters", () => {
  it("an inline filter shows its label and value, and one is enough to offer clearing", () => {
    const filters = stateOf({ stand: "dev" });
    renderWithProviders(<FilterBar defs={defs} filters={filters} />);

    const trigger = screen.getByRole("combobox", { name: "Stand" });
    expect(trigger.textContent).toContain("Stand:");
    expect(trigger.textContent).toContain("dev");

    fireEvent.click(screen.getByRole("button", { name: "Clear all" }));
    expect(filters.clear).toHaveBeenCalledTimes(1);
  });

  it("nothing to clear when no filter is on", () => {
    renderWithProviders(<FilterBar defs={defs} filters={stateOf({ stand: "" })} />);

    expect(screen.getByRole("combobox", { name: "Stand" }).textContent).toContain("all");
    expect(screen.queryByRole("button", { name: "Clear all" })).toBeNull();
  });

  it("an active inline filter without a label is page context, not a filter to clear", () => {
    const context: FilterDef[] = [{ ...defs[0], inline: { allLabel: "all" } } as FilterDef];
    renderWithProviders(<FilterBar defs={context} filters={stateOf({ stand: "dev" })} />);

    expect(screen.getByRole("combobox", { name: "Stand" }).textContent).not.toContain("Stand:");
    expect(screen.queryByRole("button", { name: "Clear all" })).toBeNull();
  });

  it("in a narrow toolbar one labelled inline filter alone still offers clearing", () => {
    const filters = stateOf({ stand: "dev" });
    renderWithProviders(
      <TableToolbarContext.Provider value>
        <FilterBar defs={defs} filters={filters} />
      </TableToolbarContext.Provider>
    );

    fireEvent.click(screen.getByRole("button", { name: "Clear all" }));
    expect(filters.clear).toHaveBeenCalledTimes(1);
  });
});

describe("FilterBar chips added through + Filter", () => {
  const toggle: FilterDef[] = [{ key: "errors", label: "Only errors", kind: "toggle" }];

  it("one active toggle chip is enough to offer clearing", () => {
    const filters = stateOf({ errors: true });
    renderWithProviders(<FilterBar defs={toggle} filters={filters} />);

    fireEvent.click(screen.getByRole("button", { name: "Clear all" }));
    expect(filters.clear).toHaveBeenCalledTimes(1);
  });

  it("nothing to clear while the toggle is off", () => {
    renderWithProviders(<FilterBar defs={toggle} filters={stateOf({})} />);

    expect(screen.queryByRole("button", { name: "Clear all" })).toBeNull();
  });
});

describe("FilterBar pinned filters", () => {
  const person: FilterDef = {
    key: "person",
    label: "Person",
    kind: "single",
    pinned: true,
    options: [
      { value: "1", label: "anna", keywords: ["anna@x.tech"] },
      { value: "2", label: "boss", keywords: ["s.barkov@x.tech"] }
    ]
  };

  it("an unset pinned filter is its own chip whose list also searches the keywords and sets the value", () => {
    const filters = stateOf({ person: "" });
    renderWithProviders(<FilterBar defs={[person]} filters={filters} />);

    expect(screen.queryByRole("button", { name: "Add filter" })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Person" }));
    fireEvent.change(screen.getByPlaceholderText("Search person…"), { target: { value: "bark" } });
    expect(screen.queryByRole("option", { name: /anna/ })).toBeNull();
    fireEvent.click(screen.getByRole("option", { name: /boss/ }));

    expect(filters.set).toHaveBeenCalledWith("person", "2");
  });

  it("a set single pinned filter is only its removable chip", () => {
    const filters = stateOf({ person: "1" });
    renderWithProviders(<FilterBar defs={[person]} filters={filters} />);

    expect(screen.queryByRole("button", { name: "Person" })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Remove filter Person: anna" }));
    expect(filters.set).toHaveBeenCalledWith("person", null);
  });

  it("a set multi pinned filter still offers its chip to add another value", () => {
    const multi = { ...person, kind: "multi" } as FilterDef;
    renderWithProviders(<FilterBar defs={[multi]} filters={stateOf({ person: ["1"] })} />);

    expect(screen.getByRole("button", { name: "Person" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Remove filter Person: anna" })).toBeTruthy();
  });
});
