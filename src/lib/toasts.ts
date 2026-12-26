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

export interface Card {
  /** Sonner's own id, never the card's key: Sonner drops an update that reaches a toast during its 200ms exit. */
  id?: ToastId;
}

/**
 * A problem: a card that stays until it is closed. `cards` holds the ones that are up, by what they say; drawing the
 * same `card` again changes it in place.
 */
export function drawCard<C extends Card>(
  cards: Map<string, C>,
  key: string,
  card: C,
  type: CardType,
  title: ReactNode,
  description?: ReactNode
): ToastId {
  cards.set(key, card);
  card.id = toast[type](title, {
    id: card.id,
    description,
    duration: Infinity,
    closeButton: true,
    onDismiss: ({ id }) => {
      if (cards.get(key)?.id === id) cards.delete(key);
    }
  });
  return card.id;
}

const said = new Map<string, Card & { count: number }>();

/** A card of a fixed text: the same `key` again counts up. `title` gets how many times it was said. */
export function showCard(
  type: CardType,
  key: string,
  title: (count: number) => ReactNode,
  description?: ReactNode
): ToastId {
  const card = said.get(key) ?? { count: 0 };
  card.count += 1;
  return drawCard(said, key, card, type, title(card.count), description);
}

/** Takes a card off the screen and leaves it in its map. Sonner's `dismiss()` without an id takes away every toast. */
export function hideCard(card: Card) {
  if (card.id !== undefined) toast.dismiss(card.id);
  card.id = undefined;
}
