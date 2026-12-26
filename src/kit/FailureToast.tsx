"use client";

import { useEffect, useRef } from "react";

import { NO_ANSWER, useAdapter, useDescribeError, useSignIn } from "../provider.js";
import { useTranslations } from "../lib/intl.js";
import { Button } from "../ui/button.js";
import { CopyButton } from "./Clipboard.js";

export interface FailureActions {
  /**
   * Sends the same request again. Give it only where a repeat is harmless: a read, or a write that
   * sets values rather than adding or triggering something. The failure of a write that got no answer
   * may hide a success, and a second "create" would make a second one.
   */
  retry?: () => unknown;
  /** Reads the screen's data again: offered where the failure means that what is on screen may be stale. */
  refresh?: () => unknown;
}

/** The card's heading: what did not work, or, without a title, the reason itself. */
export function FailureTitle({
  title,
  error,
  repeatable,
  count
}: Readonly<{ title?: string; error: unknown; repeatable: boolean; count: number }>) {
  const t = useTranslations("adminKit.failure");
  const describeError = useDescribeError();
  return (
    <>
      {title ?? describeError(error, { repeatable }).message}
      {count > 1 ? (
        <span className="ms-1.5 text-label font-medium tabular-nums text-admin-muted">
          {t("times", { count })}
        </span>
      ) : null}
    </>
  );
}

/** The heading of the one card every failed read of a page shares. */
export function ReadFailureTitle() {
  return useTranslations("adminKit.failure")("readTitle");
}

/**
 * The card's body: the reason, the one button that helps with it, and for a failure the reader
 * cannot fix the details a developer will ask for. The open and busy states come from outside: the
 * card is redrawn as a whole, because Sonner measures a toast only when its content is replaced.
 */
export function FailureBody({
  error,
  titled,
  more,
  retry,
  refresh,
  open,
  busy,
  onOpenChange,
  onRetry,
  onDone
}: Readonly<
  FailureActions & {
    error: unknown;
    /** The heading says what failed, so the reason goes here. */
    titled: boolean;
    more?: string;
    open: boolean;
    busy: boolean;
    onOpenChange: (open: boolean) => void;
    onRetry: () => void;
    /** The reader took the way out this card offered. */
    onDone: () => void;
  }
>) {
  const t = useTranslations("adminKit.failure");
  const tCommon = useTranslations("adminKit.common");
  const tErrors = useTranslations("adminKit.errors");
  const signIn = useSignIn();
  const { message, kind, generic, status, requestId, detail } = useDescribeError()(error, {
    repeatable: Boolean(retry)
  });

  const noAnswer = NO_ANSWER[kind] === true;
  const canRetry = retry && (noAnswer || kind === "server" || kind === "rateLimited" || kind === "unknown");
  const canRefresh =
    !canRetry && refresh && (noAnswer || (generic && (kind === "notFound" || kind === "conflict")));
  const canSignIn = kind === "unauthorized" && signIn;
  const facts = detail
    ? [
        ...(status ? [[t("code"), String(status)] as const] : []),
        [t("serverText"), detail] as const,
        ...(requestId ? [[tErrors("requestId"), requestId] as const] : [])
      ]
    : [];

  return (
    <>
      {titled ? <p>{message}</p> : null}
      {more ? <p className="mt-1.5">{more}</p> : null}
      {canRetry || canRefresh || canSignIn || facts.length > 0 ? (
        <div className="mt-3 flex flex-wrap gap-1.5">
          {canRetry ? (
            <Button type="button" variant="outline" size="sm" loading={busy} onClick={onRetry}>
              {tCommon("retry")}
            </Button>
          ) : null}
          {canRefresh ? (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => {
                refresh();
                onDone();
              }}
            >
              {t("refresh")}
            </Button>
          ) : null}
          {canSignIn ? (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => {
                signIn();
                onDone();
              }}
            >
              {t("signIn")}
            </Button>
          ) : null}
          {facts.length > 0 ? (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              aria-expanded={open}
              onClick={() => onOpenChange(!open)}
            >
              {t("details")}
            </Button>
          ) : null}
        </div>
      ) : null}
      {open && facts.length > 0 ? (
        <div className="mt-2.5 grid gap-2 rounded-lg bg-background/55 px-3 py-2.5 text-label">
          <dl className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-3 gap-y-1">
            {facts.map(([name, value]) => (
              <div key={name} className="contents">
                <dt className="text-admin-dim">{name}</dt>
                <dd className="[overflow-wrap:anywhere] whitespace-pre-wrap">{value}</dd>
              </div>
            ))}
          </dl>
          <CopyButton
            value={facts.map(([name, value]) => `${name}: ${value}`).join("\n")}
            label={t("copyDetails")}
            variant="link"
            size="inline"
            className="justify-self-start"
          />
        </div>
      ) : null}
    </>
  );
}

/** Takes the card away once the reader leaves the page it is about. */
export function LeavesWithPage({ onLeave }: Readonly<{ onLeave: () => void }>) {
  const pathname = useAdapter().usePathname();
  const shownOn = useRef(pathname);
  useEffect(() => {
    if (pathname !== shownOn.current) onLeave();
  }, [pathname, onLeave]);
  return null;
}
