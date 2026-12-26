# @craazzzyyfoxx/admin-kit

The admin list table, its pagination and the form kit shared by
[dudeduck](https://github.com/CraazzzyyFoxx/dudeduck),
[overwatch-tournaments](https://github.com/CraazzzyyFoxx/overwatch-tournaments) (Next.js 16) and
pm-document-rag (Vite): React 19, Tailwind 4, shadcn/ui (`new-york`), use-intl 4.

## Setup

```sh
npm i @craazzzyyfoxx/admin-kit
```

Peer dependencies the app already has: `react`, `react-dom`, `use-intl` (next-intl brings it),
`@tanstack/react-query`, `@tanstack/react-table`, `radix-ui`, `lucide-react`, `sonner`; `next` and
`next-intl` only for the `/next` adapter.

**Styles.** In `globals.css`, right after Tailwind and before the app's own `@theme`:

```css
@import "tailwindcss";
@import "tw-animate-css";
@import "@craazzzyyfoxx/admin-kit/styles.css";
```

It points Tailwind at the kit's files and adds `text-label` / `text-caption` / `text-body`,
`shadow-surface` and the `--admin-row-tint` property. The app's `@theme` overrides any of them.
An app's own type sizes take their names from one vocabulary, `text-label`, `caption`, `body`,
`ui`, `reading`, `heading`, `title`, `headline`, `display`, `figure`: the kit's `cn` files those
as font sizes, so a `className="text-ui"` passed to a kit component replaces its size. Any other
`text-<name>` reads as a colour and replaces the component's text colour instead.
The kit colours only through Tailwind's theme: shadcn's tokens as `--color-*` (`--color-card`,
`--color-primary`, …) plus `--color-success`, `--color-warning`, `--color-info` and
`--color-danger`, in whatever colour format the app uses. It reads them as utilities
(`bg-card`) or `--theme(--color-*)`, which Tailwind inlines as the app's own value, never as
`var(--color-*)`: that takes the value computed on `<html>`, so a `.dark` on `<body>` would miss it.

**Theming.** Out of the box the kit wears the shadcn tokens above. An app that wants its own look
for the kit's primitives, table, filters and fields sets `--admin-*` variables; each one left unset keeps the
default in the table. Any colour format works. Set them on the element that carries the theme
class (`.dark`), or on `:root` when the theme lives there: a variable resolves where it is
declared, so `hsl(var(--card))` declared on `:root` reads `:root`'s `--card`.

```css
.dark {
  --admin-surface: color-mix(in srgb, hsl(var(--card)) 50%, hsl(var(--background)));
  --admin-row-border: transparent;
  --admin-head-case: uppercase;
}
```

| Variable | Paints | Default |
| --- | --- | --- |
| `--admin-surface` | the framed table's card and its pinned cells | `--color-card` |
| `--admin-border` | the frame, toolbar, header and footer rules | `--color-border` |
| `--admin-row-border` | the rules between rows | `--color-border` at 70% |
| `--admin-head-bg` | header cells (opaque: the header sticks over the rows) | `--color-muted` 45% over the surface |
| `--admin-row-hover` | a hovered row | `--color-muted` |
| `--admin-row-selected` | a selected row | `--color-primary` at 8% |
| `--admin-head-fg` | column heads | `--color-muted-foreground` |
| `--admin-lead-fg` | a body row's first cell (an id column reads quieter; a name column sets the foreground) | `--color-muted-foreground` |
| `--admin-fg-muted`, `--admin-fg-dim`, `--admin-fg-faint` | the eyebrow's `muted`/`dim`/`faint` tones; footer text (dim); the search icon and an idle chip's count (faint) | `--color-muted-foreground` |
| `--admin-control-bg`, `--admin-control-border` | `Input` (and the `surface` select/combobox trigger), `Checkbox`; the border also rims an `outline` or `dashed` button, a select-like trigger and the floating panel | transparent (`--color-input` at 30% under `dark:`), `--color-input` |
| `--admin-chip-bg` | an idle filter chip's count | `--color-accent` |
| `--admin-head-weight`, `--admin-head-case`, `--admin-head-tracking` | column heads' weight, `text-transform`, `letter-spacing` | `500`, `none`, `normal` |
| `--admin-data-font` | `font-family` of eyebrows, column heads and chip counts | inherited |
| `--admin-raised`, `--admin-raised-hover` | the raised surface: an `outline` button and a select-like trigger at rest, a ghost button under the pointer, a skeleton; the same under the pointer, and the cursor row of a menu, select or command list | `--color-accent` |
| `--admin-control-border-hover` | an `outline` button or trigger's border under the pointer and while its panel is open | `--color-input` |
| `--admin-panel` | the floating panel of popovers, menus, select and combobox lists, tooltips | `--color-popover` |
| `--admin-separator` | the hairline between a menu's or list's groups | `--color-border` |
| `--admin-edge` | the 1px light along the top edge of a raised surface (outline button, floating panel, modal) | none |
| `--admin-sheen` | the same light on a filled button | white at 18% |
| `--admin-link` | a `link` button's text (`text-admin-link`); set it where `--color-primary` is too dim on the surface | `--color-primary` |
| `--admin-toast`, `--admin-toast-border` | a toast's fill and a line's rim (a card's rim takes its tone); one step lighter than `--admin-panel`, which it lies over | `--color-popover`, `--color-border` |
| `--admin-toast-lift` | the height of the app's own chrome at the foot of the window (a phone's tab bar): toasts stand above it | `0px` |
| `--admin-toast-start` | the width of the app's sidebar: toasts centre on the area beside it | `0px` |

The framed table's shadow is `shadow-surface`, shared with `Card`: `--shadow-surface: none` in the
app's `@theme` flattens both. The same roles exist as utilities (`bg-admin-surface`,
`border-admin`, `text-admin-dim`, …) for an app's own surfaces to match.

**Messages.** The kit's strings sit under `adminKit`; merge them into the app's next-intl messages,
or, without next-intl, give them to use-intl's `<IntlProvider locale messages>`:

```ts
import { en, ru } from "@craazzzyyfoxx/admin-kit/messages";

const messages = { ...appMessages[locale], ...{ en, ru }[locale] };
```

**Toasts.** Mount the one `Toaster` inside `AdminKitProvider` (and inside `QueryClientProvider`), and give
react-query the two configs that report a failed request once:

```tsx
import { mutationFailures, queryFailures, type MutationFailureMeta } from "@craazzzyyfoxx/admin-kit/kit/request-failures";
import { Toaster } from "@craazzzyyfoxx/admin-kit/ui/toaster";

new QueryClient({
  mutationCache: new MutationCache(mutationFailures),
  queryCache: new QueryCache(queryFailures((error, query) => false /* true: say nothing */)),
  // By default a write made offline waits without a word and goes out by itself when the network is back.
  defaultOptions: { mutations: { networkMode: "always" } }
});

declare module "@tanstack/react-query" {
  interface Register { mutationMeta: MutationFailureMeta }
}
```

`notify.success("Saved")` from anywhere; nothing at all for a failed mutation, only its `meta`:

| `meta` | The failure |
| --- | --- |
| `{ errorTitle: t("renameError") }` | a card under this heading; the same action working later takes it away. A function when the heading depends on what was sent |
| `{ errorTitle, errorRow: ({ id }) => id }` | the same for a control that every row of a list has: only a success on the same row takes the failure away |
| `{ errorTitle, retrySafe: true }` | the card offers "Retry" until the reader leaves the page or something else goes through. Only for a one-click control that sets a value on one row, or removes it, by the row's own id: a repeated list or document undoes what others changed since, and "the current" image may be another one by now. A dialog and an editor have a button of their own |
| `{ suppressErrorToast: true }` | the form, the dialog or the `SaveBar` says it. With an `errorTitle` too: the mutation's own `onError` toasts under that title (`notify.apiError(error, { title, row })`, `row` as in `errorRow`), and a success takes it away |

A read that failed gets no toast when its `error` reaches a `LoadErrorNote` or a `DataTable`; a screen with a
state of its own calls `useErrorShown(error)`. A note over several reads takes an array of their errors. The
page's other reads that failed for the same reason stay silent too and are asked again after its retry.
Outside react-query: `notify.apiError(error, { title })`.

**Provider.** Optional: without it a failed request shows the `Error`'s message, and the kit runs
on `browserAdapter`: the History API (a change is announced as `popstate`), a plain `<a>` and
use-intl's `useTranslations`. A Next app passes Next's router and next-intl:

```tsx
import { AdminKitProvider } from "@craazzzyyfoxx/admin-kit/provider";
import { nextAdapter } from "@craazzzyyfoxx/admin-kit/next";

<AdminKitProvider adapter={nextAdapter} describeError={describeError} onSignIn={openSignIn}>
  {children}
</AdminKitProvider>
```

`describeError(error)` says what the app knows: `message` only when it is written for the reader (left out, the
kit words the failure by `status` or `kind`), `detail` for the server's own text, `requestId`, and `write` for a
request that may have changed something. `useDescribeError()` gives a component the resolved result: `message` is
all there is to say, the server's text included when a write was refused and the app has no words for it; `reason`
leaves that text out, for a place that shows `detail` itself.

Another router supplies its own `AdminKitAdapter` (`usePathname`, `useSearchParams`, `useRouter`,
`Link`, `useTranslations`): a module constant, because the kit calls its hooks as hooks.

**Vitest.** In a Next app inline the package (`test.server.deps.inline: ["@craazzzyyfoxx/admin-kit"]`):
`/next` imports `next/navigation` and `next/link`, which Node cannot resolve on its own. Suites that
render the kit bare and mock `next/navigation` or `next-intl` make `nextAdapter` the default in
their setup file:

```ts
vi.mock("@craazzzyyfoxx/admin-kit/provider", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@craazzzyyfoxx/admin-kit/provider")>();
  const { nextAdapter } = await import("@craazzzyyfoxx/admin-kit/next");
  return { ...actual, useAdapter: () => nextAdapter };
});
```

## Imports

| Path | Holds |
| --- | --- |
| `@craazzzyyfoxx/admin-kit/data-table` | `DataTable`, `columnMeta`, `createKebabColumn`, filters, types (and `/data-table/<file>` for the rest) |
| `@craazzzyyfoxx/admin-kit/kit/<name>` | `ConfirmDialog`, `EntityFormDialog`, `EmptyNote` (`LoadErrorNote`, optional `onRetry`), `ErrorDetails`, `notify` (toasts), `request-failures` (react-query's failures as toasts, `useErrorShown`), `Clipboard` (`CopyButton` takes a `label`: a text button that says «Copied» on itself for 1.5 s instead of a toast; a refused copy toasts `copyFailed`), `FilterBar` (an inline `single` filter takes `inline.showLabel`: the trigger reads «Стенд: dev»; with it one active inline filter is enough to show «Clear all»; without it the filter is page context. A `single` or `multi` filter with `pinned` is its own dashed chip «+ Человек» that opens its searchable list at once, instead of an entry behind «+ Filter»; an option's `keywords` are searched too, not shown), `useFilters` (`useFilters(defs, { shallow })` writes the URL with the History API, for client-component list pages in Next; don't mix shallow and router writers on one page), `ServerSearchCombobox`, `useSearchComboboxQuery`, `useUnsavedGuard`, `SaveBar` (`guardNavigation`, `onDirtyChange`), `Countdown` (`to`, `warnBelowMs`) with `useNow(intervalMs)`, `dates` (`formatTimeRu`, `formatDayRu`, `formatDateTimeRu`: Russian day and time by the browser's calendar day; no React) |
| `@craazzzyyfoxx/admin-kit/ui/<name>` | The primitives the kit is built from, on shadcn's API (`button`, `select`, `dialog`, `popover`, `tooltip`, `table`, …) plus `data-pagination`, `infinite-scroll` and `toaster`. An app imports these instead of keeping its own copies, and themes them through `--admin-*`. `status-badge` is a status as tone, icon and text (`StatusBadge`, `tone`, `icon`); `button` also has the `accent`, `positive`, `warning`, `dashed` and `ghost-destructive` variants and the `inline`, `label` and `icon-toolbar` sizes, and a `loading` prop (disabled, `aria-busy`, a spinner before the label; ignored with `asChild`; `AlertDialogAction` takes it too); a disabled button keeps its pointer events, so a tooltip can say why; `card` is a bare surface (its header, content and footer pad themselves; the title uses the app's `text-heading`), and it and its title take `asChild`; `table` a `wrapperClassName`; `popover` `animate` and `PopoverClose`; `select`/`combobox` a `variant` (`surface`); `input` a `size` and `controlSurfaceClass`; `dialog` a `panel` variant plus `MODAL_SURFACE_CLASS`, `PANEL_CONTENT_CLASS`, `ModalCloseButton` and `ToastsInReach` (the keyboard's way to the toasts over a modal) for a sheet; `skeleton` a `text` variant; `spinner` a `label` that announces it (decorative without one); `tooltip` `TOOLTIP_DELAY`; `collapsible` (`Collapsible`, `CollapsibleTrigger`, `CollapsibleContent`) opens its content with a 150 ms height animation, none under `prefers-reduced-motion`. |
| `@craazzzyyfoxx/admin-kit/provider` | `AdminKitProvider`, `useDescribeError`, `useAdapter`, `browserAdapter`, `AdminKitAdapter`, `ErrorDescription`, `FailureKind` |
| `@craazzzyyfoxx/admin-kit/next` | `nextAdapter` |
| `@craazzzyyfoxx/admin-kit/messages` | `en`, `ru` |
| `@craazzzyyfoxx/admin-kit/styles.css` | See Setup |

## DataTable

- **Two data modes.** Server (`queryKey`/`queryFn`, one page per request) or client (`rows`,
  everything in memory: search, sort, filters and paging run locally).
- **A failed fetch.** The table says the failure (title, the error's message through `describeError`, status and request id) with a retry under its toolbar instead of its empty state; rows already loaded stay. Server mode does it for its own query; client mode takes the caller's `error` and `onRetry`. `useListFailed` tells a screen that has to know it too.
- **Nothing to show.** `emptyMessage`; under a search, a column filter or the screen's own filters (`onClearFilters`, given while one is on) it says that nothing matches and offers to clear them.
- **Cursor feed.** `feed={{ hasNextPage, isFetchingNextPage, fetchNextPage, isError }}` over a `useInfiniteQuery`: `rows` holds every page loaded so far, all of them render (`paging` is ignored), and a footer where they end loads the next page; a failed page is retried from that footer.
- **URL is the state.** Page, search, page size, sort and column filters are mirrored into the
  query string and restored from it; back/forward works. `urlState="docs"` puts them under
  `docs.page`, `docs.sort`, … so two tables on one screen keep apart; `urlState={false}` keeps
  them in the component (and drops saved views, which are URLs).
- **Rows per page.** In the View menu: "Auto · N" (a `pages` table without `initialPageSize` fits
  its page to the viewport) and `pageSizeOptions` (default 10, 25, 50, 100). The pick is
  remembered per screen in localStorage; a link's `?per_page=` wins over it.
- **One section of a page.** `fillViewport={false}`: the table is as tall as its rows instead of
  taking the viewport's height (no vertical cap, only horizontal scrolling), and offers no "Auto"
  page size.
- **Where it fits.** The box is measured against the table's nearest scrolling container (an app
  shell with an inner scrolling `main` works, its bottom padding included), the window otherwise.
- **Paging.** Seven fixed page slots (the arrows never move), a "…" that opens a jump-to-page
  field, `‹ Page [n] of N ›` on phones. `[` / `]` page, Shift+`[` / `]` go to the ends (physical
  keys); the reader turns them off in the View menu, a screen turns them off with
  `pageHotkeys={false}` or rebinds them. A loading page dims its rows, the next page is
  prefetched, and a new page starts at the table's top.
- **Selection.** Checkbox column with paint-select, Shift/Ctrl ranges, keyboard selection;
  server-mode selection survives paging; `bulkActions` in a floating bar with "Select all N".
- **Columns.** Columns that all declare a `size` share the table's leftover width in proportion to it.
  Persisted visibility (`columnsStorageKey`), drag to reorder, drag to resize,
  `meta`: `sticky`, `align`, `valign`, `ellipsis`, `nowrap`, `className`, `headerTooltip`,
  `onCell`, `filter`, `searchValue`, `csvExtra` (what the cell shows besides its value, as CSV columns).
- **Rendering.** Sticky header in its own scroll box, virtualised body past 100 rows, grouped
  rows (`groupRows`, `groupBy`, `groupsCollapsed`), expandable details (`renderExpanded`, controlled by `expanded`/`onExpandedChange`, on phone cards too), `scrollToRowId` (+ `onScrolledToRow`), `rowLabel` (names each chevron), density (`defaultDensity`,
  `compact` unless the screen says `comfortable`, until the reader picks one in the View menu; the
  pick is one setting for every table), cards below `md`
  (`renderMobileCard`), search highlighting, `summary`, `framed={false}` inside another card.
- **Row actions.** `createKebabColumn`, mirrored in the right-click / long-press menu.
- **Toolbar.** `toolbarLead` (tabs that pick the list) on a row of its own; search and the screen's
  `FilterBar` (`toolbar`); refresh (server mode always, client mode with `onRetry`); one "View" menu
  (CSV, density, page shortcuts, rows per page, sort for cards, grouping, saved views, columns); the
  screen's `commands`. `notice` is a strip under it. The footer holds only the range
  ("1–15 of 1 860"), `summary` and the pager.

Props are documented on `DataTableProps` in `src/data-table/types.ts`.

## Development

```sh
npm ci
npm test          # vitest, happy-dom
npm run typecheck
npm run build     # tsc file by file into dist/: "use client" stays on every module
```

Working on the kit inside an app: `npm run dev` here (`tsc --watch`), then `npm link
@craazzzyyfoxx/admin-kit` in the app (`bun link` for bun). If the app's bundler refuses the
symlink, use [`yalc`](https://github.com/wclr/yalc) (`yalc publish` here, `yalc add` there).

## Releasing

Bump `version` in `package.json`, add the entry to `CHANGELOG.md`, push a `vX.Y.Z` tag: the
`publish` workflow tests, builds and publishes to npm with provenance. Versions stay `0.x` while
the API settles; a breaking change bumps the minor.
