"use client";

import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useSyncExternalStore,
  type AnchorHTMLAttributes,
  type ComponentType,
  type ReactNode
} from "react";
import { useTranslations } from "use-intl";

/** Why a request failed, as far as the reader is concerned: it picks the wording and the button. */
export type FailureKind =
  | "network"
  | "unavailable"
  | "timeout"
  | "server"
  | "unauthorized"
  | "forbidden"
  | "notFound"
  | "conflict"
  | "invalid"
  | "tooLarge"
  | "rateLimited"
  | "unknown";

/** What the app knows about a failed request. */
export interface ErrorDescription {
  /** The reason in the reader's words. Left out, the kit words it by `kind`. */
  message?: string;
  status?: number;
  requestId?: string;
  /** Follows from `status` when left out; `network` is a request that got no answer at all. */
  kind?: FailureKind;
  /** The request was a write: one that got no answer may still have gone through, and the reader is told to check. */
  write?: boolean;
  /** The server's own text, when `message` does not carry it: a toast keeps it under "Details". */
  detail?: string;
}

/** What the kit shows for a failed request. */
export interface ResolvedError extends ErrorDescription {
  /**
   * All there is to tell the reader, for a place without "Details" (a field, a save bar, a dialog): a refused write the
   * app has no words for ends with the server's own text.
   */
  message: string;
  /** `message` without the server's text, for a place that keeps `detail` apart. */
  reason: string;
  kind: FailureKind;
  /** The wording is the kit's: the app had none for this failure. */
  generic: boolean;
}

/** The query string as the kit reads it: `URLSearchParams`, or Next's read-only one. */
export type AdminKitSearchParams = Pick<URLSearchParams, "get" | "getAll" | "has" | "toString">;

export interface AdminKitRouter {
  push(href: string): void;
  replace(href: string, options?: { scroll?: boolean }): void;
}

/**
 * The app's router and translator, as the kit uses them. The hooks are called as hooks, so the
 * object must be the same for the app's whole life: a module constant, never built in render.
 */
export interface AdminKitAdapter {
  usePathname(): string;
  useSearchParams(): AdminKitSearchParams | null;
  useRouter(): AdminKitRouter;
  Link: ComponentType<AnchorHTMLAttributes<HTMLAnchorElement> & { href: string }>;
  /** use-intl's, or next-intl's (the same function, bound to Next's provider). */
  useTranslations: typeof useTranslations;
}

export interface AdminKitConfig {
  /** Turns anything a request can throw into what the kit shows. Default: the `Error`'s message. */
  describeError?: (error: unknown) => ErrorDescription;
  /** Opens the app's sign-in: a toast about an ended session offers it. */
  onSignIn?: () => void;
  /** Default: `browserAdapter`. A Next app passes `nextAdapter` from `/next`. */
  adapter?: AdminKitAdapter;
}

const defaultDescribeError = (error: unknown): ErrorDescription => ({
  message: error instanceof Error ? error.message : String(error)
});

const subscribe = (onChange: () => void) => {
  window.addEventListener("popstate", onChange);
  return () => window.removeEventListener("popstate", onChange);
};

// A pushed or replaced entry announces itself as `popstate`, the one event an app without a router
// (and the kit's own tables) already listens to.
const go = (method: "pushState" | "replaceState", href: string) => {
  window.history[method](null, "", href);
  window.dispatchEvent(new PopStateEvent("popstate", { state: null }));
};

const browserRouter: AdminKitRouter = {
  push: (href) => go("pushState", href),
  replace: (href) => go("replaceState", href)
};

/** For an app without a router: the address bar is the store, links are `<a>`, strings come from use-intl's `IntlProvider`. */
export const browserAdapter: AdminKitAdapter = {
  usePathname: () =>
    useSyncExternalStore(
      subscribe,
      () => window.location.pathname,
      () => "/"
    ),
  useSearchParams: () => {
    const search = useSyncExternalStore(
      subscribe,
      () => window.location.search,
      () => ""
    );
    return useMemo(() => new URLSearchParams(search), [search]);
  },
  useRouter: () => browserRouter,
  Link: (props) => <a {...props} />,
  useTranslations
};

const AdminKitContext = createContext<
  Required<Pick<AdminKitConfig, "describeError" | "adapter">> & Pick<AdminKitConfig, "onSignIn">
>({
  describeError: defaultDescribeError,
  adapter: browserAdapter
});

/** The app's hooks into the kit; without it the kit falls back to plain error messages and `browserAdapter`. */
export function AdminKitProvider({
  describeError = defaultDescribeError,
  onSignIn,
  adapter = browserAdapter,
  children
}: Readonly<AdminKitConfig & { children: ReactNode }>) {
  const value = useMemo(
    () => ({ describeError, onSignIn, adapter }),
    [describeError, onSignIn, adapter]
  );
  return <AdminKitContext.Provider value={value}>{children}</AdminKitContext.Provider>;
}

const KIND_BY_STATUS: Record<number, FailureKind> = {
  400: "invalid",
  401: "unauthorized",
  403: "forbidden",
  404: "notFound",
  408: "timeout",
  409: "conflict",
  410: "notFound",
  412: "conflict",
  413: "tooLarge",
  422: "invalid",
  429: "rateLimited",
  502: "unavailable",
  503: "unavailable",
  504: "timeout"
};

/** The kinds that leave a write's outcome unknown: no answer came back. */
export const NO_ANSWER: Partial<Record<FailureKind, true>> = {
  network: true,
  unavailable: true,
  timeout: true
};

/**
 * What to tell the reader about a failed request: the app's `describeError`, and the kit's own
 * wording by kind where the app has none. `repeatable` is a request the reader may simply send
 * again, so a write without an answer is not told to check first.
 */
export function useDescribeError() {
  const { describeError, adapter } = useContext(AdminKitContext);
  const t = adapter.useTranslations("adminKit.failure");
  return useCallback(
    (error: unknown, { repeatable = false }: { repeatable?: boolean } = {}): ResolvedError => {
      const described = describeError(error);
      const kind =
        described.kind ??
        (described.status === undefined
          ? "unknown"
          : (KIND_BY_STATUS[described.status] ?? (described.status >= 500 ? "server" : "unknown")));
      const { status, write, detail } = described;
      const generic = !described.message;
      const checkFirst = write && NO_ANSWER[kind] && !repeatable;
      const reason = described.message || (checkFirst ? `${t(kind)} ${t("checkFirst")}` : t(kind));
      const refused = generic && detail && write !== false && status !== undefined && status < 500;
      return {
        ...described,
        kind,
        generic,
        reason,
        message: refused ? `${reason} ${t("serverText")}: ${detail}` : reason
      };
    },
    [describeError, t]
  );
}

export const useSignIn = () => useContext(AdminKitContext).onSignIn;
export const useAdapter = () => useContext(AdminKitContext).adapter;
