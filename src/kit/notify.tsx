"use client";

import type { ReactNode } from "react";
import { toast, type ExternalToast } from "sonner";

import {
  cardCount,
  dismissCard,
  dismissCards,
  redrawCard,
  showCard,
  showLine,
  type CardType,
  type LineType
} from "../lib/toasts.js";
import { FailureBody, FailureTitle, type FailureActions } from "./FailureToast.js";

/** `duration` only for a line that asks something: "Undo", an offer. */
export type LineOptions = Pick<ExternalToast, "id" | "description" | "action" | "duration">;
export type CardOptions = Pick<ExternalToast, "id" | "description" | "action" | "cancel">;

export interface FailureOptions extends FailureActions {
  /** What did not work: "Could not save the stage". Left out, the reason is the heading. */
  title?: string;
  /** More to say under the reason: the steps that come first. */
  description?: string;
}

const line = (type: LineType) => (message: string, options?: LineOptions) =>
  showLine(type, message, options);

const card = (type: CardType) => (message: string, { id, ...options }: CardOptions = {}) => {
  const { description } = options;
  const key = String(id ?? `${type}\n${message}\n${typeof description === "string" ? description : ""}`);
  return showCard(type, key, (count) => ({
    ...options,
    title: count > 1 ? <FailureTitle title={message} error={null} repeatable count={count} /> : message
  }));
};

const titleKey = (title: string | undefined) => `failure\n${title ?? ""}\n`;
const failureKey = (title: string | undefined, error: unknown) =>
  titleKey(title) + (error instanceof Error ? error.message : String(error));

/** Draws a failure's card and keeps it current while the reader opens its details or retries. */
export function showFailure(
  error: unknown,
  {
    key,
    heading,
    titled,
    more,
    onRetryFailed,
    footer,
    retry,
    refresh
  }: FailureActions & {
    key: string;
    heading: (count: number) => ReactNode;
    /** The heading says what failed, so the reason goes under it. */
    titled: boolean;
    more?: string;
    /** The repeat failed too; `before` is the card's count when it started. */
    onRetryFailed: (error: unknown, before: number) => void;
    footer?: ReactNode;
  }
) {
  let state = { open: false, busy: false };

  const content = (count: number) => ({
    title: heading(count),
    description: (
      <>
        <FailureBody
          error={error}
          titled={titled}
          more={more}
          retry={retry}
          refresh={refresh}
          {...state}
          onOpenChange={(open) => redraw({ open })}
          onRetry={() => void run()}
          onDone={() => dismissCard(key)}
        />
        {footer}
      </>
    )
  });
  const redraw = (next: Partial<typeof state>) => {
    state = { ...state, ...next };
    redrawCard("error", key, content);
  };
  const run = async () => {
    const before = cardCount(key);
    redraw({ busy: true });
    try {
      await retry?.();
      dismissCard(key);
    } catch (next) {
      redraw({ busy: false });
      onRetryFailed(next, before);
    }
  };

  return showCard("error", key, content);
}

function apiError(error: unknown, options: FailureOptions = {}) {
  const { title, description, ...actions } = options;
  const key = failureKey(title, error);
  return showFailure(error, {
    ...actions,
    key,
    titled: title !== undefined,
    more: description,
    heading: (count) => (
      <FailureTitle title={title} error={error} repeatable={Boolean(actions.retry)} count={count} />
    ),
    onRetryFailed: (next, before) => {
      const failed = failureKey(title, next);
      // A mutation's cache has reported it by now; a retry of the caller's own has not.
      const said = failed === key ? cardCount(key) !== before : cardCount(failed) > 0;
      if (!said) apiError(next, options);
      // Another reason has a card of its own.
      if (failed !== key) dismissCard(key);
    }
  });
}

/**
 * Toasts, callable from anywhere: components, hooks, mutation callbacks, plain modules.
 *
 * A confirmation (`success`, `info`, `message`) is one line that leaves by itself, and the new one
 * replaces the old. A problem (`error`, `warning`, `apiError`) is a card that stays until it is
 * closed; the same one again counts up. A failed mutation needs no call here: `mutationFailures`
 * (`kit/request-failures`) reports it.
 */
export const notify = {
  success: line("success"),
  info: line("info"),
  message: line("message"),
  error: card("error"),
  warning: card("warning"),
  /** Any thrown value: what failed (`title`), why (`describeError`), and the button that helps. */
  apiError,
  /** Takes away the failures of an action that has worked since. */
  dismissFailures: (title: string) => dismissCards(titleKey(title)),
  dismiss: toast.dismiss
};
