# Changelog

## 0.14.0
- `Toaster` (`ui/toaster`) and `notify` (`kit/notify`). A confirmation is one line at the foot of the page that
  leaves by itself, the new one replacing the old; a problem is a card with what failed, why and what to do,
  and it stays until it is closed. The same problem again counts up. Why: an app's toasts were one box in
  four colours, and "Saved" looked like "Not deleted". An app drops its own Sonner `Toaster` and mounts
  this one inside `AdminKitProvider`.
- `mutationFailures` and `queryFailures` (`kit/request-failures`), configs for react-query's caches: a failed
  mutation is one toast under its `meta.errorTitle`, gone when the same action works (on the same row, with
  `meta.errorRow`); a failed first load is a toast only when no screen says the same, one card per reason.
  Why: a global handler plus an `onError` said one failure twice, and a list its own error plus a toast.
  `meta.retrySafe` offers "Retry" for a one-click change of one row, until the reader leaves the page or
  something else goes through; any other write without an answer offers to refresh the data and check first.
- `useErrorShown(error)` for a screen with an error state of its own; it and `LoadErrorNote` take an array when
  one note stands for several reads.
- A toast can be pressed over an open modal, and pressing it leaves the modal open; Alt+T takes the keyboard
  to it and Escape back. Why: the modal took the click on the toast's close button and closed itself. A sheet
  of the app's own puts `ToastsInReach` (`ui/dialog`) into its content.
- `ConfirmDialog` ignores Escape while `pending`. Why: a refusal that came after it was said nowhere.
- `SaveBar` and the table's bulk bar publish their height as `--admin-bar-h`; toasts stand above them. Why:
  a toast landed on Discard and Save.
- **Breaking.** `describeError` may leave `message` out, and `useDescribeError()` returns a resolved failure:
  `message` is always there, worded by the kind of failure (no connection, unavailable, no permission, …) in
  en and ru when the app has no words of its own. `ErrorDescription` gains `kind`, `write` and `detail`
  (the server's text, kept under "Details"). An app whose API messages are not written for the reader stops
  passing them as `message` and passes them as `detail`. A field, a save bar or a dialog has no "Details", so
  the resolved `message` of a refused write ends with that text; `reason` is `message` without it. The hook
  now needs the kit's messages (an `IntlProvider`) even with a `describeError` of the app's own.
- **Breaking.** `LoadErrorNote` says the reason whenever it has an `error`; `showMessage` is gone. The generic
  sentence stays for a note without one. Why: "check your connection" was the text of a missing permission.
- `AdminKitProvider` takes `onSignIn`: the toast about an ended session offers it.

## 0.13.0
- `DataTable` server mode says its own failure: the page's error with a retry inside the card, as client
  mode does. `useListFailed` stays for a screen that has to know it too. Why: every list drew its own
  note above the card, so the card jumped down and the failure was said twice. An app that still does
  drops that note.
- `DataTable`: a refresh button beside "View" (the View menu's first item on a narrow table). Server mode
  reads the page on screen again and marks the list's other cached pages stale; client mode shows it when
  it has `onRetry`. `onRetry` may return a promise, and the icon spins until it settles; in server mode it
  replaces the table's own read, for a screen that shows more of the same data. Why: apps added their own
  "Reload" command to some of their lists.
- `DataTable` takes `notice`: a strip under the toolbar for what the reader must deal with first. Why: a
  banner above the card pushed the whole list down.
- `DataTable` takes `onClearFilters`, given while the screen's own filters (`filterKey`) are on: an empty
  result then says nothing matches them and offers to clear them. Why: the table knew only its column
  filters, so a list emptied by a chip said there was nothing yet.
- `columnMeta({ csvExtra })`: what a cell shows besides the column's value goes to the CSV as columns of its
  own. Why: a description moved under the name disappeared from the export of the current view.
- Columns that all declare a `size` share the leftover width in proportion to it; a pinned column stretches
  only when no other pin's offset counts its width. Why: on a wide window the data stood on the left with a
  gap in front of the row's menu.
- The actions column is 56px wide (was 80px), a text column after a numeric one starts 24px in, and a
  right-aligned sortable head puts its arrow before the text. Why: headers did not line up with their
  numbers, and a number touched the text after it.
- A pinned block's edge line shows only while the table scrolls sideways.
- Below `md` the first load draws placeholders. Why: a phone said "nothing here" while the rows loaded.
- Auto page size counts the last row with the rule it does not draw. Why: rows measured one pixel short
  put one row too many on the page and cut it off.
- Auto page size remembers the row height each table measured (localStorage). Why: a table whose rows are
  taller than the estimate asked for two page sizes on every visit, and the page flickered between them.
- A click that only ends a text selection does not open the row.
- The focused row has an outline instead of a ring. Why: a ring on a `<tr>` hides under pinned cells, and
  WebKit paints none.

## 0.12.2
- `DataTable` with `fillViewport`: when less than 240px is left under the card (a short window, a tall
  header), the scroll box is no longer held at 240px but left as tall as its rows, and the page
  scrolls alone; a fitted page keeps the row count a 240px box holds. Why: the held box overflowed the
  page, and one list had two scrollbars.

## 0.12.1
- `DataTable` with `fillViewport`: the scroll box is a whole number of pixels, and the space under the
  card is taken up to the next pixel. Why: under content that ends off the pixel grid (a 20.39px line)
  the page ended a fraction of a pixel past its scroller, and Chrome showed a second scrollbar beside
  the table's own.

## 0.12.0
- `DataTable` server mode: a page marked `anchored: true` (`PaginatedResponse.anchored`) carries
  another page than the one asked for — the page holding a row the request anchored on, as a link to
  one entry does. The table moves to that `page`, replacing the history entry. The caller drops its
  anchor once the page is in (`onPageRowsChange` sees `anchored`). Why: a link to an old journal
  entry could not open on the entry's page.
- `DataTable`: the visually hidden row hint sits in a positioned box. Why: absolutely placed against
  the page, it stretched a screen whose scroller is not positioned into a second scrollbar.

## 0.11.0
- `FilterBar`: a `single` or `multi` filter takes `pinned`. It is its own dashed chip «+ Человек»
  in the bar that opens the filter's searchable list straight away, instead of an entry behind
  "+ Filter"; a chosen value is the usual removable chip in its place, and a `single` hides the
  dashed chip while it has a value. `inline` wins over it. Why: behind "+ Filter" a frequent filter
  took three clicks, and an inline select had no search.
- `FilterOption.keywords`: more text the picker's search matches besides the label (a person's
  email and name), not shown. Why: putting the email into the label made the chip too long.

## 0.10.1
- `FilterChip`: an active chip wears its hue as a rim and a 12% wash, and its text and count in
  `foreground`. Why: the hue as text was 4.37:1 (light) and 3.25:1 (dark) on its own wash for a stock
  blue primary; now 14.6:1 and 11.5:1 at worst, for any accent.
- `FilterBar`: a chip added through "+ Filter" always offers "Clear all", also when it is the only
  one (a lone toggle chip had none). An unlabelled inline filter stays page context.
- `DataTable`: the select / expand column's `<th>` carries a visually hidden name («Выбор» /
  «Раскрыть»; "Select" / "Expand") instead of being empty. Why: axe `empty-table-header`.

## 0.10.0
- `ui/status-badge`: tone + icon + text, one badge for every status. Why: apps drew status as bare
  coloured text.
- `kit/Countdown` (`m:ss`, warning under two minutes, "expired" at zero), `useNow`, and
  `kit/dates` (`formatTimeRu`, `formatDayRu`, `formatDateTimeRu`: «Сегодня», «Вчера, 27 ноя»,
  «31 дек 2025», by the browser's calendar day). Why: apps hand-rolled timers and `Intl` gives
  «нояб.».
- `Button` takes `loading` (disabled, `aria-busy`, a spinner before the label; ignored with
  `asChild`), and has a `warning` variant (the tonal warning surface). `AlertDialogAction` takes
  `loading` too; `SaveBar` and `ConfirmDialog` use it instead of a hand-drawn spinner. The `link`
  variant is coloured by `--admin-link` (`text-admin-link`), falling back to `--color-primary`.
  Why: an app on the dark theme had a 3.56:1 link, and every busy button drew its own spinner.
- `CopyButton` takes `label`, `variant` and `size`: with a label it says "Copied" on the button for
  1.5 s (no toast) and announces it in a live region. A refused copy toasts `common.copyFailed`
  ("Could not copy") and leaves the button as it was; the icon button's check also lasts 1.5 s now.
- `ui/collapsible`: `Collapsible`, `CollapsibleTrigger`, `CollapsibleContent` on Radix; the content
  opens and closes with a 150 ms height animation (off under reduced motion). Why: the kit had no
  collapsible, and an app kept its own copy without animation.
- `DataTable`: `rowLabel` names each row's chevron ("Expand Row 1" / «Развернуть: …») instead of
  the same "Expand details" on every row; an opened row's details grow with a 150 ms height
  animation (off under reduced motion); `onScrolledToRow` is called once right after the table
  scrolls to `scrollToRowId`. Why: a screen reader heard N identical buttons, and the details
  appeared with a jump.
- `FilterBar`: an inline filter takes `inline.showLabel`, so its trigger reads «Стенд: dev» /
  «Стенд: все» instead of a bare value, and one active labelled inline filter is enough to show
  "Clear all" (it was missing when a page had only inline filters). An unlabelled inline filter
  stays page context, as in 0.9. The Russian text is «Сбросить фильтры». Why: a trigger saying
  «dev» did not say what it filters.

## 0.9.0
- `DataTable` takes `expanded` and `onExpandedChange`: a screen opens a row's details itself
  (a link to one record) and keeps them in its own state. Without `expanded` the table keeps it,
  as before.
- `renderExpanded` reaches the cards below `md`: a card gets the same chevron, and its details
  open under it. Why: on a phone a row with details had no way to show them.
- Fix: new `rows` (a refetch) no longer fold the open rows (`autoResetExpanded: false`).
- `DataTable` takes `scrollToRowId`: the row is scrolled into the middle of the view once per
  id, in a virtualised body too, where it may not be rendered yet.

## 0.8.1
- Fix: a `shallow` `useQueryParams`/`useFilters` write builds from the address bar, which native
  history writes update at once, not from `useSearchParams`, which Next syncs later; the pending
  query merge stays for router writes.
- Fix: editing the search box before the debounce has settled on a search read from the URL no
  longer drops that search from the URL or resets the page early; the URL and the page follow a
  debounced search only once it is the latest input.
- Fix: a server-mode Auto `DataTable` no longer clamps the linked page against the previous
  request's total and page size while the measured-size request loads.
- `useFilters(defs, { shallow })`: with `shallow`, filter writes go through the History API instead
  of the router, as `useQueryParams` already allows (default off, unchanged). Why: in Next a filter
  write through `router.replace` is an async transition, and a `DataTable` History write during it
  makes Next drop the filter change; client-component list pages can opt in (Next 14.1+).
- Fix: an Auto `DataTable` whose linked `?page=` looks past the end by the estimated page size shows
  the estimate's last page until its rows are measured (the URL keeps the linked page), then the
  linked page by the measured size. Why: with the page unrendered no row was ever measured, and
  the table stayed empty.
- Fix: `DataTable` keeps the `?page=` of a link or history entry that carries no filter. Why: the
  URL read and the URL write ran in the same commit, and the write still held the page-1 state of
  before the read, so it rewrote the URL without the page; the same went for a search read from the
  URL, whose debounce lagging behind the input reset the page to 1. A URL read is never written back.
- Fix: `DataTable` with Auto page size keeps a deep link's `?page=` through its startup fits.
  Why: the estimated-row-height fit was replaced by the measured one when the rows arrived, and
  that correction was treated as a window resize, rebasing `?page=2` to page 1 or 3. Only a real
  resize (or a density change) after that rebases the page. A page past the last one is clamped, but
  only once the rows are measured, so an estimate cannot move the linked page.
- Fix: `useQueryParams`/`useFilters` merge each write against the latest pending query, not only
  the rendered one. Why: two writes before the first navigation rendered (removing two filter
  chips quickly in Next, where the second navigation discards the first) both started from the
  same snapshot, so the first edit was lost. The pending query is dropped on any change of the
  rendered query, and when the last hook instance on its pathname unmounts or the pathname
  changes; a write that changes nothing is not recorded.

## 0.8.0
- `DataTable` client mode takes `error` and `onRetry`: a failed fetch is said under the toolbar
  (with the error's own message, status and request id, and a retry) instead of the empty state,
  which claimed there was nothing; rows already loaded stay.
- `DataTable` takes `feed` (`hasNextPage`, `isFetchingNextPage`, `fetchNextPage`, `isError`) for a
  client table over a cursor feed: every loaded row renders, `paging` is ignored, and the footer
  where the rows end (inside the scroll box; under the cards on a phone) loads the next page.
- `DataTable` takes `defaultDensity` (`compact` by default, as before): a screen's row density
  while the reader has saved no choice of their own.
- `LoadErrorNote`: `onRetry` is optional; `showMessage` adds `describeError(error).message`.

## 0.7.1

- `DataTable` measures the space below its card against the nearest scrolling ancestor (computed
  `overflow-y` of `auto`/`scroll`/`overlay`), the window only when there is none. Why: in an app
  shell whose `main` scrolls, the document never overflows, so the box ignored the padding below
  the card and the page scrolled by exactly that padding next to the table's own scrollbar.
- `fillViewport={false}` no longer caps the scroll box's height. Why: 0.7.0 promised a table as
  tall as its rows, but the box was still capped to the viewport (240 px at least), so a section
  below the first screen scrolled inside the page. The sticky header therefore scrolls away with the
  page on a long such table, and its body is no longer virtualised (the box does not scroll, so
  windowing only costs); an infinite list watches the page for its end instead of the box.
- An `overflow-y: auto` ancestor counts only if its content overflows it: Tailwind's
  `overflow-x-auto` computes `overflow-y` to `auto` too, and such a container never scrolls.

## 0.7.0

Breaking: only `/next` imports Next. A Next app passes its router and next-intl through the
provider: `<AdminKitProvider adapter={nextAdapter}>` with `nextAdapter` from
`@craazzzyyfoxx/admin-kit/next`; its test setup makes `nextAdapter` the default (see README, Vitest).

- Why: the kit ran only under Next (`next/navigation`, `next/link`, `next-intl`), so a Vite app
  could not use it without stubbing Next.
- `AdminKitProvider` takes `adapter` (`usePathname`, `useSearchParams`, `useRouter`, `Link`,
  `useTranslations`). Without it the kit uses `browserAdapter`: the History API, announcing each
  change as `popstate`, a plain `<a>` and use-intl's `useTranslations`.
- Peers: `use-intl` (next-intl brings it); `next` and `next-intl` are optional, for `/next`.
- `DataTable` takes `urlState`: a string puts its params under `<prefix>.`, so two tables on one
  screen keep apart; `false` keeps its state out of the URL and hides saved views.
- `DataTable` takes `fillViewport={false}` for a table that is one section of a page: as tall as
  its rows, no "Auto" page size, no filling of the viewport under `paging="all"`/`"infinite"`.
- `--admin-lead-fg` paints a body row's first cell, muted as before: an app whose first column is
  the row's name sets it to its foreground.

## 0.6.1

- `DataTable` with `paging="all"` or `"infinite"` fills the viewport on desktop like an Auto-paged
  one: a search down to a few rows no longer leaves the card, and an inspector stretched beside it,
  ending halfway down the screen. Row fitting stays Auto-only (`useTableScrollBox` takes `fit`
  apart from `fill`).

## 0.6.0

Breaking: the primitives keep the geometry and behaviour of the app they were extracted from, and
take their colours from `--admin-*` roles. An app that imported them as stock shadcn sees them change.

- Why: the primitives were stock shadcn with the variant and size NAMES an app's code calls, but
  shadcn's VALUES. Every call site compiled and silently changed look: `size="icon-xs"` went from a
  20px box with a 14px glyph to 24px with 12px, an `outline` button lost its raised surface, menus
  gained a drop shadow, dialogs a black scrim.
- `button`: `rounded-lg`, a 2px offset focus ring, semibold filled variants with a top sheen that
  brighten under the pointer, the raised `outline` surface. A disabled button keeps its pointer
  events (a tooltip can still say why); each variant resets its own hover instead. `sm` is 13px,
  `icon-sm` 28px with a 14px glyph, `icon-xs` 20px with a 14px glyph, `xs` and `icon-xs` take the
  label size.
- An unsized icon inside a control is sized by `[&_:where(svg:not([class*=size-]))]` (specificity
  0,1,0): an icon's own `size-*` keeps its size, and a caller's `[&_svg]:size-5` now wins.
- `input`: `rounded-lg`, 40px below `sm`. `select`: the trigger's `size` reaches the list rows.
  `checkbox`: indeterminate draws a dash. `skeleton`: the raised fill. `table`: cells in
  `text-caption`, heads in the eyebrow voice, wrapping allowed.
- Overlays (`popover`, menus, select and combobox lists, `tooltip`): one floating panel, 10px radius,
  the control border, a 1px top light, no drop shadow. `tooltip` opens after `TOOLTIP_DELAY`
  (150ms) instead of at once. Menu labels speak in the eyebrow voice; radio items show a check.
- `dialog`/`alert-dialog`: the page colour at 80% as the scrim, the card fill, no drop shadow, fade
  only; a 28px close button; titles `text-heading`, descriptions `text-body`.
  `MODAL_SURFACE_CLASS` no longer sets a border width, so a sheet's one-sided border stays one-sided;
  `MODAL_OVERLAY_CLASS`, `MODAL_CONTENT_CLASS`, `MODAL_HEADER_CLASS`, `MODAL_TITLE_CLASS` and
  `MODAL_DESCRIPTION_CLASS` are exported.
- `spinner` is decorative unless given a `label`, which renders a `role="status"` with that text. A
  bare `<Spinner />` used to announce "Loading": pass `label` where it is the only loading cue.
- `CommandDialog`'s default title and description come from the kit's messages
  (`adminKit.commandPalette`).
- `tone` and `status-dot` paint danger in `--color-danger`, not `--color-destructive`.
- New theme roles, each with a shadcn default (README "Theming"): `--admin-raised`,
  `--admin-raised-hover`, `--admin-control-border-hover`, `--admin-panel`, `--admin-separator`,
  `--admin-edge`, `--admin-sheen`.
- `cn` knows the whole type-role vocabulary (`text-ui`, `reading`, `headline`, `display`,
  `figure` joined `label` … `title`). An app's `text-ui` used to read as a text colour: it deleted a
  button's `text-primary-foreground` and kept its `text-sm` beside it.

## 0.5.0

Breaking: `Card` is a bare surface again.

- `Card` drops `flex flex-col gap-5 py-5`: fill, border, radius and `shadow-surface` only. A card
  built from its own regions (a table, a ruled list, an inspector) was getting 20px of padding and
  gap stacked on every region's own, in every app that composed cards that way.
- `CardHeader` (`p-6`, a flex column), `CardContent` and `CardFooter` (`p-6 pt-0`) pad themselves.
  `CardTitle` takes the app's `text-heading` type role.
- Removed: `Card`'s `variant="panel"` (a bare card needs no opt-out), `CardAction`, and the
  `ui/panel` module; `PanelVariant` and `PANEL_CONTENT_CLASS` live in `ui/dialog` as before 0.4.0.
- `DataTable` and `SaveBar` set the flex layout they relied on themselves.

## 0.4.0

- `Card` takes `variant="panel"`: flush (no `py-5`, no `gap-5`), clipping, the same
  `PANEL_CONTENT_CLASS` as `DialogContent variant="panel"`. For a card that is a work surface made
  of its own ruled regions, which each pad themselves; the default's padding stacked on theirs.

## 0.3.1

- `TooltipContent` opens on the shared floating panel (`floatingPanelClass`: `bg-popover`, border,
  shadow) like every other overlay, instead of shadcn's inverted `bg-foreground`, which painted a
  white tooltip on a dark theme. The arrow goes with it; `sideOffset` defaults to 4. `IconTooltip`'s
  hint line moves from `text-background/70` to `text-muted-foreground` to stay readable on the panel.

## 0.3.0

- Theming: `--admin-*` variables recolour the table (surface, rules, header, row hover and
  selection), the eyebrow tones, filter-chip counts, the search icon, `Input` and `Checkbox`,
  and set the column heads' weight, case, tracking and the label font. Unset, every one falls
  back to the shadcn token it used before, so nothing changes until an app sets them. README
  "Theming" lists them.
- `styles.css` adds the matching utilities (`bg-admin-surface`, `border-admin`,
  `border-admin-row`, `text-admin-{head,muted,dim,faint}`, `font-admin-{head,data}`,
  `tracking-admin-head`, `admin-head-case`, `bg-admin-control`, `border-admin-control`,
  `bg-admin-chip`); `cn` merges the type ones against `font-*`, `tracking-*` and case classes.

## 0.2.0

- Rows per page moved from the table footer into the View menu, as a radio list: "Auto · N"
  shows how many rows the fit gives. The footer keeps the range, the summary and the pager, at
  a fixed height.
- The pick is remembered per screen (localStorage, under the table's preferences key);
  `?per_page=` in a link still wins.
- Default `pageSizeOptions` are 10, 25, 50, 100 (15 is gone from the list; it stays the size of a
  phone's card list).

## 0.1.0

First release: dudeduck's admin `DataTable` (with the reworked pagination), kit and the shadcn
primitives they use, moved out of the app.

- Colours only through Tailwind's theme (`--color-*` read as utilities or `--theme()`, never
  `var(--color-*)`), so the kit renders in apps whose tokens are oklch values or HSL triplets,
  with the theme class on `<html>` or `<body>` alike.
- `host.ts` is gone: routing comes from `next/*`, error text from `AdminKitProvider`'s
  `describeError`.
- Strings live under the `adminKit` namespace (`@craazzzyyfoxx/admin-kit/messages`, en and ru).
- overwatch-tournaments' behavior tests run here, on happy-dom.
- Primitives cover overwatch-tournaments' API too: `button` variants `accent`, `positive`, `dashed`,
  `ghost-destructive`, sizes `inline`, `label`, `icon-toolbar`, `type="button"` by default and
  `selectTriggerClass(size, variant)`; `card`/`card` title `asChild`; `table` `wrapperClassName`;
  `popover` `animate` and `PopoverClose`; `select`/`combobox` `variant="surface"`; `input` `size` and
  `controlSurfaceClass`; `dialog` `variant="panel"` with the sheet's shared exports and a translated
  close label; `skeleton` `variant="text"`; `icon-tooltip` without children; `SaveBar`
  `guardNavigation` and `onDirtyChange`.
