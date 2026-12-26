"use client";

import type { ReactNode } from "react";
import { toast, type ExternalToast } from "sonner";

import { FailureTitle } from "../lib/FailureToast.js";
import { reportFailure, type Failure } from "../lib/failures.js";
import { showCard, showLine, type CardType, type LineType } from "../lib/toasts.js";

/** `duration` only for a line that asks something: "Undo", an offer. */
export type LineOptions = Pick<ExternalToast, "id" | "description" | "action" | "duration">;
export interface CardOptions {
  /** One card per id, whatever it says. */
  id?: string;
  description?: ReactNode;
}

const line = (type: LineType) => (message: string, options?: LineOptions) =>
  showLine(type, message, options);

const card = (type: CardType) => (message: string, { id, description }: CardOptions = {}) =>
  showCard(
    type,
    id ?? `${type}\n${message}\n${typeof description === "string" ? description : ""}`,
    (count) => (count > 1 ? <FailureTitle title={message} error={null} repeatable count={count} /> : message),
    description
  );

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
  /** Any thrown value: what failed (`title`), why (`describeError`), and what to do. */
  apiError: (error: unknown, options?: Pick<Failure, "title" | "description">) => reportFailure({ ...options, error }),
  dismiss: toast.dismiss
};
