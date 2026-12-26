import type { ReactNode } from "react";
import { toast, type ExternalToast } from "sonner";

export type LineType = "success" | "info" | "message";
export type CardType = "error" | "warning";
export type ToastId = string | number;

/** A line's shortest stay; a longer text stays 70ms per character. */
const LINE_MS = 3000;
/** A line with something to read or press under its text. */
const LONG_LINE_MS = 6000;

let currentLine: ToastId | undefined;

/** A confirmation: one line that leaves by itself. The new one replaces the one still on screen. */
export function showLine(type: LineType, message: string, options?: ExternalToast): ToastId {
  if (currentLine !== undefined && currentLine !== options?.id) toast.dismiss(currentLine);
  currentLine = toast[type](message, {
    duration:
      options?.description || options?.action
        ? LONG_LINE_MS
        : Math.max(LINE_MS, message.length * 70),
    ...options
  });
  return currentLine;
}

interface Card {
  id: ToastId;
  count: number;
}

/** The cards on screen, by what they say: the same problem again counts up instead of stacking. */
const cards = new Map<string, Card>();

export interface CardContent extends Omit<ExternalToast, "id" | "duration" | "closeButton"> {
  title: ReactNode;
}

/**
 * A problem: a card that stays until it is closed or `dismissCard` takes it. `content` gets how many
 * times the same problem was reported while its card is up.
 *
 * The toast's id is Sonner's own, never the key: Sonner drops an update that reaches a toast during
 * its 200ms exit, and with it the second failure.
 */
export function showCard(type: CardType, key: string, content: (count: number) => CardContent): ToastId {
  const shown = cards.get(key);
  const count = (shown?.count ?? 0) + 1;
  const id = drawCard(type, key, content(count), shown?.id);
  cards.set(key, { id, count });
  return id;
}

/** Redraws the card under `key` with new content, if it is still up. Sonner measures it again. */
export function redrawCard(type: CardType, key: string, content: (count: number) => CardContent) {
  const shown = cards.get(key);
  if (shown) drawCard(type, key, content(shown.count), shown.id);
}

function drawCard(type: CardType, key: string, { title, onDismiss, ...rest }: CardContent, id?: ToastId) {
  return toast[type](title, {
    ...rest,
    id,
    duration: Infinity,
    closeButton: true,
    onDismiss: (dismissed) => {
      if (cards.get(key)?.id === dismissed.id) cards.delete(key);
      onDismiss?.(dismissed);
    }
  });
}

/** How many times the problem under `key` was reported; 0 when its card is not up. */
export const cardCount = (key: string) => cards.get(key)?.count ?? 0;

export function dismissCard(key: string) {
  const shown = cards.get(key);
  if (!shown) return;
  cards.delete(key);
  toast.dismiss(shown.id);
}

/** Every card whose key starts with `prefix`: all the failures of one action. */
export function dismissCards(prefix: string) {
  for (const key of [...cards.keys()]) if (key.startsWith(prefix)) dismissCard(key);
}
