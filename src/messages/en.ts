/** The kit's strings; an app merges them into its next-intl messages (they sit under `adminKit`). */
export const en = {
  "adminKit": {
    "table": {
      "copyRow": "Copy row",
      "copy": "Copy “{value}”",
      "rows": "Rows",
      "range": "{start}–{end} of {total}",
      "rowsPerPage": "Rows per page",
      "rowsAuto": "Auto · {count}"
    },
    "dataTable": {
      "noRecords": "Nothing here yet.",
      "search": "Search…",
      "clearSearchAndFilters": "Clear search and filters",
      "clearSearch": "Clear search",
      "clearFilters": "Clear filters",
      "collapseDetails": "Collapse details",
      "expandDetails": "Expand details",
      "expandRow": "Expand {label}",
      "collapseRow": "Collapse {label}",
      "selectRow": "Select row {id}",
      "selectVisibleRows": "Select visible selectable rows",
      "selectColumn": "Select",
      "expandColumn": "Expand",
      "sortPriority": "Sort priority {index}",
      "sortHint": "Click to sort, Shift+click to add a second sort",
      "sort": "Sort",
      "sortAsc": "Ascending",
      "sortDesc": "Descending",
      "resize": "Resize {id} column",
      "resizeHint": "Drag to resize, double-click to reset",
      "actions": "Actions",
      "actionsFor": "Actions for {label}",
      "refreshing": "Refreshing results…",
      "refresh": "Refresh",
      "selectedRowsOtherPages": "Selected rows not on this page are included in bulk actions",
      "exportSelected": "{count, plural, one {Export # selected row as CSV} other {Export # selected rows as CSV}}",
      "selectedOnOtherPages": "{count} selected on other pages",
      "selectAllMatching": "Select all {count}",
      "selectingAll": "Selecting all rows…",
      "selectAllFailed": "Could not select all rows",
      "exportCurrent": "Export the current view as CSV",
      "compactRows": "Compact rows",
      "pageHotkeys": "Page shortcuts",
      "core": "Core",
      "meta": "Meta",
      "admin": "Admin",
      "columns": "Columns",
      "resetColumns": "Reset to defaults",
      "views": "Views",
      "view": "View",
      "deleteView": "Delete view {name}",
      "saveViewPrompt": "Save current view…",
      "saveView": "Save current view",
      "viewName": "View name",
      "rowFallback": "row {id}",
      "noMatchSearch": "Nothing matches the search.",
      "noMatchFilters": "Nothing matches these filters.",
      "noMatchBoth": "Nothing matches the search and filters.",
      "rowHint": "Use the Up and Down arrows to move between rows{select, select, yes {, Space to select, Shift with an arrow to extend the selection} other {}}{open, select, yes {, Enter to open the focused row} other {}}.",
      "doubleClickHint": "Double-click to open"
    },
    "actions": {
      "back": "Back",
      "bulkActions": "Bulk actions",
      "selectedSummary": "<num>{count}</num> selected",
      "clearSelection": "Clear selection",
      "save": "Save",
      "removeFilter": "Remove filter {label}",
      "addFilter": "Add filter",
      "filter": "Filter",
      "backToFilterList": "Back to filter list",
      "filterBy": "Filter by…",
      "searchPicker": "Search {label}…",
      "noFilters": "No filters available.",
      "nothingMatchesShort": "Nothing matches.",
      "clearAll": "Clear all",
      "activeFilters": "Active filters"
    },
    "commandPalette": {
      "title": "Command palette",
      "description": "Search for a command to run…"
    },
    "infiniteScroll": {
      "rows": "rows",
      "progress": "Showing {loaded, number} {unit}",
      "progressOf": "Showing {loaded, number} of {total, number} {unit}",
      "loading": "Loading more {unit}…",
      "loadMore": "Load more {unit}",
      "retry": "Try loading {unit} again",
      "error": "Unable to load more {unit}. Check your connection and try again."
    },
    "pagination": {
      "label": "Pagination",
      "previous": "Previous page",
      "next": "Next page",
      "goToPage": "Go to page {page}",
      "jump": "Jump to page",
      "go": "Go",
      "page": "Page",
      "ofTotal": "of {total}",
      "status": "Page {page} of {total}"
    },
    "common": {
      "copy": "Copy",
      "copied": "Copied",
      "copyFailed": "Could not copy",
      "hide": "Hide",
      "show": "Show",
      "confirm": {
        "cascade": "This also removes:",
        "typeToConfirm": "Type <code>{name}</code> to confirm"
      },
      "cancel": "Cancel",
      "pageState": {
        "error": {
          "title": "Unable to load this section",
          "description": "The request failed. Check your connection and try again."
        }
      },
      "retry": "Retry",
      "save": "Save",
      "saving": "Saving…",
      "close": "Close"
    },
    "entityForm": {
      "couldNotSave": "Could not save your changes.",
      "discardChanges": "Discard changes",
      "unsavedDescription": "You have unsaved changes in this form. Leave now and the current edits will be lost."
    },
    "saveBar": {
      "unsavedChanges": "Unsaved changes",
      "save": "Save changes",
      "discard": "Discard",
      "discardTitle": "Discard changes?",
      "discardDescription": "You have unsaved changes in this form. Leave now and the current edits will be lost.",
      "discardConfirm": "Discard and leave"
    },
    "countdown": {
      "expired": "expired"
    },
    "errors": {
      "status": "HTTP {status}",
      "requestId": "Request ID"
    },
    "failure": {
      "network": "No connection to the server. Check your internet.",
      "unavailable": "The service is unavailable right now.",
      "timeout": "The answer did not arrive in time.",
      "server": "The server failed. If it happens again, send the details to the developers.",
      "unauthorized": "Your session has ended. Sign in again to continue.",
      "forbidden": "You do not have permission for this.",
      "notFound": "This no longer exists. Refresh the data and check.",
      "conflict": "The data has changed. Refresh it and check.",
      "invalid": "The server did not accept these values. Check them and try again.",
      "tooLarge": "This is too large to send.",
      "rateLimited": "Too many requests. Wait a little and try again.",
      "unknown": "The request failed.",
      "checkFirst": "The change may have gone through. Refresh the data and check before trying again.",
      "readTitle": "Part of this page did not load",
      "refresh": "Refresh data",
      "signIn": "Sign in",
      "details": "Details",
      "copyDetails": "Copy details",
      "code": "Status",
      "serverText": "Server said",
      "times": "×{count}"
    },
    "toast": {
      "region": "Notifications"
    }
  }
};
