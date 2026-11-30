"use client";

import { Fragment, useEffect, useState, type ReactNode } from "react";
import { useTranslations } from "../lib/intl.js";
import { ChevronLeft, ListFilter, Plus, X } from "lucide-react";
import { useDebounce } from "use-debounce";

import { Button } from "../ui/button.js";
import { Combobox, ComboboxCheck, ComboboxMeta } from "../ui/combobox.js";
import { CommandGroup, CommandItem } from "../ui/command.js";
import { FilterChip } from "../ui/filter-chip.js";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue
} from "../ui/select.js";
import { useTableToolbarNarrow } from "../data-table/toolbar-context.js";
import {
  isFilterActive,
  type FilterState,
  type FilterDef,
  type FilterOption,
  type FilterValue
} from "./useFilters.js";

export interface FilterBarProps {
  defs: FilterDef[];
  filters: FilterState;
  /**
   * Filter controls that are not a `FilterDef` — a range picker, a "pending"
   * shortcut — drawn with the inline selects. Never a command: those are the
   * table's `commands`.
   */
  extraFilters?: ReactNode;
}

/** One active chip: which filter, which value, and how to drop it. */
interface ActiveChip {
  id: string;
  /** The filter's key: a pinned filter draws its chips in its own place. */
  key: string;
  label: string;
  onRemove: () => void;
}

function optionLabel(def: FilterDef, value: string): string {
  if (def.kind === "single" || def.kind === "multi") {
    return def.options.find((option) => option.value === value)?.label ?? value;
  }
  return value;
}

const isOn = (value: FilterValue | undefined, option: FilterOption) =>
  Array.isArray(value) ? value.includes(option.value) : value === option.value;

/** One option of a picker list: its mark, label, facet count and whether it is on. */
function optionItem(option: FilterOption, selected: boolean, onSelect: () => void) {
  return (
    <CommandItem key={option.value} value={option.label} keywords={option.keywords} onSelect={onSelect}>
      {option.icon}
      <span className="min-w-0 flex-1 truncate">{option.label}</span>
      {option.count !== undefined ? <ComboboxMeta>{option.count}</ComboboxMeta> : null}
      <ComboboxCheck selected={selected} />
    </CommandItem>
  );
}

/** The "no value" item of an inline select: Radix forbids an empty item value. */
const INLINE_ALL = "__all__";

type InlineDef = Extract<FilterDef, { kind: "single" }> & {
  inline: { allLabel: string; showLabel?: boolean };
};


type PinnedDef = Extract<FilterDef, { kind: "single" | "multi" }>;
/**
 * The one filter surface for the admin panel: removable chips + a "+ Filter"
 * popover holding everything not yet applied.
 *
 * It replaced both earlier conventions at once — a "Filter by tournament"
 * `<Select>` in the table toolbar and the per-column funnel popovers — so a
 * screen has exactly one place where "narrow this list" lives, and that place
 * writes the URL.
 *
 * In a narrow table toolbar its pieces become the toolbar row's own items:
 * the picker shrinks to an icon with the active count beside the search, and
 * the chips, inline selects and extra filters take a row below, only while
 * there are any.
 */
export function FilterBar({ defs, filters, extraFilters }: Readonly<FilterBarProps>) {
  const t = useTranslations("adminKit.actions");
  const narrow = useTableToolbarNarrow();
  const [open, setOpen] = useState(false);
  const [pickerKey, setPickerKey] = useState<string | null>(null);
  /** The picker's search field, shared by both levels; reset whenever the level changes. */
  const [query, setQuery] = useState("");
  const [debouncedEntityQuery] = useDebounce(query, 250);
  const [entityResults, setEntityResults] = useState<FilterOption[]>([]);
  /**
   * Labels for entity values, learnt when the user picks one. The URL carries
   * only the id, so after a reload the chip falls back to showing that id
   * rather than inventing a name it has not been told.
   */
  const [entityLabels, setEntityLabels] = useState<Record<string, string>>({});

  /**
   * A filter is offered only when it is a choice: a toggle, a search, or a
   * list with two or more options. An option nobody holds is not offered.
   */
  const offered = defs
    .map((def) =>
      def.kind === "single" || def.kind === "multi"
        ? { ...def, options: def.options.filter((option) => option.count !== 0) }
        : def
    )
    .filter((def) => def.kind === "toggle" || def.kind === "entity" || def.options.length > 1);
  // An inline filter is its own select and a pinned one its own chip: neither is a "+ Filter" entry.
  const inline = offered.filter(
    (def): def is InlineDef => def.kind === "single" && def.inline !== undefined
  );
  const inlineKeys = new Set(inline.map((def) => def.key));
  const pinned = offered.filter(
    (def): def is PinnedDef =>
      (def.kind === "single" || def.kind === "multi") &&
      def.pinned === true &&
      !inlineKeys.has(def.key)
  );
  const pinnedKeys = new Set(pinned.map((def) => def.key));
  const available = offered.filter((def) => !inlineKeys.has(def.key) && !pinnedKeys.has(def.key));
  /** The pinned filter whose list is open, and that list's search field. */
  const [pinnedKey, setPinnedKey] = useState<string | null>(null);
  const [pinnedQuery, setPinnedQuery] = useState("");
  const picker = available.find((def) => def.key === pickerKey) ?? null;

  useEffect(() => {
    if (!picker || picker.kind !== "entity") return;
    let cancelled = false;
    void picker.search(debouncedEntityQuery).then((results) => {
      if (!cancelled) setEntityResults(results);
    });
    return () => {
      cancelled = true;
    };
  }, [picker, debouncedEntityQuery]);

  const openLevel = (key: string | null) => {
    setPickerKey(key);
    setQuery("");
  };

  const closePicker = () => {
    setOpen(false);
    openLevel(null);
    setEntityResults([]);
  };

  const write = (def: FilterDef, value: FilterValue | null) => {
    const dropped = def.resets?.(value) ?? [];
    if (dropped.length === 0) filters.set(def.key, value);
    else
      filters.setMany({
        ...Object.fromEntries(dropped.map((key) => [key, null])),
        [def.key]: value
      });
  };

  // Every def, not only the offered ones: a value already in the URL must
  // stay removable even when its filter has no second option to offer.
  const chips: ActiveChip[] = [];
  for (const def of defs) {
    if (inlineKeys.has(def.key)) continue;
    const value = filters.values[def.key];
    if (!isFilterActive(value)) continue;

    if (Array.isArray(value)) {
      for (const item of value) {
        chips.push({
          id: `${def.key}:${item}`,
          key: def.key,
          label: `${def.label}: ${optionLabel(def, item)}`,
          onRemove: () =>
            write(
              def,
              value.filter((other) => other !== item)
            )
        });
      }
      continue;
    }

    const shown =
      value === true
        ? def.label
        : `${def.label}: ${
            def.kind === "entity"
              ? entityLabels[`${def.key}:${value}`] ?? String(value)
              : optionLabel(def, String(value))
          }`;
    chips.push({ id: def.key, key: def.key, label: shown, onRemove: () => write(def, null) });
  }

  const closePinned = () => {
    setPinnedKey(null);
    setPinnedQuery("");
  };

  const selectOption = (def: FilterDef, option: FilterOption, close = closePicker) => {
    if (def.kind === "multi") {
      // The picker stays open: every option shows whether it is on, and a
      // click flips just that one.
      const current = filters.values[def.key];
      const list = Array.isArray(current) ? current : [];
      write(
        def,
        list.includes(option.value)
          ? list.filter((value) => value !== option.value)
          : [...list, option.value]
      );
      return;
    }
    if (def.kind === "entity") {
      setEntityLabels((previous) => ({
        ...previous,
        [`${def.key}:${option.value}`]: option.label
      }));
    }
    write(def, option.value);
    close();
  };

  const pickerValue = picker ? filters.values[picker.key] : undefined;

  /** Options for the second popover level. A `toggle` never reaches it. */
  const pickerOptions: FilterOption[] =
    picker === null || picker.kind === "toggle"
      ? []
      : picker.kind === "entity"
        ? entityResults
        : picker.options;

  const inlineSelects = inline.map((def) => {
    const value = filters.values[def.key];
    return (
      <Select
        key={def.key}
        value={typeof value === "string" && value !== "" ? value : INLINE_ALL}
        onValueChange={(next) => write(def, next === INLINE_ALL ? null : next)}
      >
        <SelectTrigger size="sm" aria-label={def.label} className="w-auto min-w-36 gap-2">
          {def.inline.showLabel ? (
            <span className="text-muted-foreground">{def.label}:</span>
          ) : null}
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value={INLINE_ALL}>{def.inline.allLabel}</SelectItem>
          {def.options.map((option) => (
            <SelectItem key={option.value} value={option.value}>
              <span className="flex items-center gap-2">
                {option.icon}
                {option.label}
              </span>
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    );
  });

  const chipButton = (chip: ActiveChip) => (
    <FilterChip
      key={chip.id}
      active
      aria-label={t("removeFilter", { label: chip.label })}
      onClick={chip.onRemove}
    >
      {chip.label}
      <X aria-hidden className="size-3" />
    </FilterChip>
  );
  const chipButtons = chips.filter((chip) => !pinnedKeys.has(chip.key)).map(chipButton);

  // A pinned filter keeps its place: its value chips, then a dashed chip naming it that opens its
  // list straight away, while it can take a value (a multi always can).
  const pinnedChips = pinned.map((def) => {
    const value = filters.values[def.key];
    const own = chips.filter((chip) => chip.key === def.key);
    return (
      <Fragment key={def.key}>
        {own.map(chipButton)}
        {def.kind === "multi" || own.length === 0 ? (
          <Combobox
            open={pinnedKey === def.key}
            onOpenChange={(next) => {
              if (next) setPinnedKey(def.key);
              else closePinned();
            }}
            trigger={
              // A menu trigger, not a toggle: drop the chip's `aria-pressed`.
              <FilterChip aria-pressed={undefined} className="border-dashed text-muted-foreground">
                <Plus aria-hidden className="size-3" />
                {def.label}
              </FilterChip>
            }
            searchValue={pinnedQuery}
            onSearchValueChange={setPinnedQuery}
            searchPlaceholder={t("searchPicker", { label: def.label.toLowerCase() })}
            emptyMessage={t("nothingMatchesShort")}
          >
            <CommandGroup>
              {def.options.map((option) =>
                optionItem(option, isOn(value, option), () => selectOption(def, option, closePinned))
              )}
            </CommandGroup>
          </Combobox>
        ) : null}
      </Fragment>
    );
  });

  const pickerPopover =
    available.length > 0 ? (
      <Combobox
        open={open}
        onOpenChange={(next) => (next ? setOpen(true) : closePicker())}
        trigger={
          // A menu trigger, not a toggle: drop the chip's `aria-pressed`.
          narrow ? (
            // The chips sit on a row of their own here; the count says they are there. 40px below `sm`,
            // the search field's height there.
            <FilterChip
              aria-label={t("addFilter")}
              aria-pressed={undefined}
              count={chips.length > 0 ? chips.length : undefined}
              className="max-sm:h-10"
            >
              <ListFilter aria-hidden className="size-3.5" />
            </FilterChip>
          ) : (
            <FilterChip aria-label={t("addFilter")} aria-pressed={undefined}>
              <Plus aria-hidden className="size-3" />
              {t("filter")}
            </FilterChip>
          )
        }
        header={
          picker === null ? null : (
            <div className="flex items-center gap-1 border-b border-border/60 px-2 py-1.5">
              <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                onClick={() => openLevel(null)}
                aria-label={t("backToFilterList")}
                className="text-muted-foreground"
              >
                <ChevronLeft aria-hidden />
              </Button>
              <span className="text-xs font-medium text-foreground">{picker.label}</span>
            </div>
          )
        }
        searchValue={query}
        onSearchValueChange={setQuery}
        searchPlaceholder={
          picker === null ? t("filterBy") : t("searchPicker", { label: picker.label.toLowerCase() })
        }
        emptyMessage={picker === null ? t("noFilters") : t("nothingMatchesShort")}
        shouldFilter={picker?.kind !== "entity"}
      >
        <CommandGroup>
          {picker === null
            ? available.map((def) => (
                <CommandItem
                  key={def.key}
                  value={def.label}
                  onSelect={() => {
                    if (def.kind === "toggle") {
                      write(def, true);
                      closePicker();
                      return;
                    }
                    openLevel(def.key);
                  }}
                >
                  {def.label}
                </CommandItem>
              ))
            : pickerOptions.map((option) =>
                optionItem(option, isOn(pickerValue, option), () => selectOption(picker, option))
              )}
        </CommandGroup>
      </Combobox>
    ) : null;

  // Every chip was added by the user through "+ Filter", so one is enough. A labelled inline filter
  // is on too (no chip, so count it); an unlabelled one is page context (the game on per-game pages)
  // and "Clear all" has never touched it alone.
  const inlineActive = inline.some(
    (def) => def.inline.showLabel && isFilterActive(filters.values[def.key])
  );
  const clearAll =
    chips.length > 0 || inlineActive ? (
      <Button
        type="button"
        variant="ghost"
        size="sm"
        onClick={filters.clear}
        className="text-muted-foreground"
      >
        {t("clearAll")}
      </Button>
    ) : null;

  if (narrow) {
    const hasRow =
      inline.length > 0 || Boolean(extraFilters) || chips.length > 0 || pinned.length > 0;
    return (
      // `contents`: the picker is the toolbar row's item, beside the search; the rest is its last row.
      <div className="contents">
        {pickerPopover}
        {hasRow ? (
          <div className="order-last flex basis-full flex-wrap items-center gap-2">
            {inlineSelects}
            {extraFilters}
            {pinned.length > 0 || chips.length > 0 || clearAll ? (
              <div
                role="group"
                aria-label={t("activeFilters")}
                className="flex flex-wrap items-center gap-2"
              >
                {pinnedChips}
                {chipButtons}
                {clearAll}
              </div>
            ) : null}
          </div>
        ) : null}
      </div>
    );
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
      {inlineSelects}
      {extraFilters}
      <div
        role="group"
        aria-label={t("activeFilters")}
        className="flex flex-wrap items-center gap-2"
      >
        {pinnedChips}
        {chipButtons}
        {pickerPopover}
        {clearAll}
      </div>
    </div>
  );
}
