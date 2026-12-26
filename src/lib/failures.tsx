import { FailureBody, FailureTitle, LeavesWithPage, ReadFailureTitle } from "./FailureToast.js";
import { drawCard, hideCard, type Card } from "./toasts.js";

export interface Failure {
  error: unknown;
  /** What did not work. Left out, the reason is the heading. */
  title?: string;
  /** More to say under the reason: the steps that come first. */
  description?: string;
  /** A first load of the page: the kit words the heading, and the card leaves with the page. */
  read?: true;
  /** What it did not work on. Failures of one title and one reason share a card, which keeps them apart by this. */
  target?: string;
  /** Sends the same request again. What comes of it is reported or settled as the first attempt was. */
  retry?: () => Promise<unknown> | void;
  /** Reads the screen's data again: offered where the failure means that what is on screen may be stale. */
  refresh?: () => unknown;
}

interface FailureCard extends Card {
  /** The latest of its failures, the one the details are about. */
  last: Failure;
  /** How to repeat each of its failures, by target. */
  retries: Map<string, Failure["retry"]>;
  count: number;
  open: boolean;
  busy: boolean;
}

const cards = new Map<string, FailureCard>();
/** What the page says by itself right now, by the error's text, and in how many places. */
const onPage = new Map<string, number>();

export const textOf = (error: unknown) => (error instanceof Error ? error.message : String(error));
const readKey = (text: string) => `read\n${text}`;
const keyOf = ({ read, title = "", error }: Failure) =>
  read ? readKey(textOf(error)) : `action ${title}\n${textOf(error)}`;

/** One failure is one card; the same one again counts up. */
export function reportFailure(failure: Failure) {
  // Called off by the reader or by the screen: nothing failed.
  if (failure.error instanceof Error && failure.error.name === "AbortError") return;
  const { read, title, target } = failure;
  const key = keyOf(failure);
  // The same action on the same thing, refused for another reason now: its old card is out of date.
  if (target !== undefined) settleFailure({ read, title, target }, key);
  const card: FailureCard = cards.get(key) ?? { last: failure, retries: new Map(), count: 0, open: false, busy: false };
  card.last = failure;
  card.count += 1;
  card.retries.set(target ?? "", failure.retry);
  draw(key, card);
}

/**
 * The action has worked since: off its card, and the last one takes the card along. An action without a title is not
 * known by anything, so its card stays until it is closed.
 */
export function settleFailure(
  { read, title, target }: Pick<Failure, "read" | "title"> & { target: string },
  except?: string
) {
  if (!read && title === undefined) return;
  for (const [key, card] of cards) {
    if (key === except || card.last.read !== read || card.last.title !== title) continue;
    if (!card.retries.delete(target)) continue;
    card.count = card.retries.size;
    if (card.count > 0) draw(key, card);
    else close(key, card);
  }
}

/**
 * The page says a failure of its own until the returned function is called. An outage fails every read of a page at
 * once: while one place says it, the reads that failed the same way are silent, and when it stops saying it (its
 * retry, usually) they are asked again along with it.
 */
export function sayOnPage(text: string) {
  const key = readKey(text);
  onPage.set(text, (onPage.get(text) ?? 0) + 1);
  const toasted = cards.get(key);
  if (toasted) draw(key, toasted);
  return () => {
    const places = onPage.get(text)! - 1;
    if (places > 0) {
      onPage.set(text, places);
      return;
    }
    onPage.delete(text);
    // Once the page has settled: a reader who left it took its reads along.
    setTimeout(() => {
      const silent = cards.get(key);
      if (!silent || onPage.has(text)) return;
      close(key, silent);
      for (const retry of silent.retries.values()) void Promise.resolve(retry?.()).catch(() => {});
    });
  };
}

function close(key: string, card: FailureCard) {
  cards.delete(key);
  hideCard(card);
}

function draw(key: string, card: FailureCard) {
  const { error, title, description, read, refresh } = card.last;
  if (read && onPage.has(textOf(error))) {
    cards.set(key, card);
    hideCard(card);
    return;
  }

  const change = (next: Partial<FailureCard>) => {
    // It may have been closed, or have worked, meanwhile.
    if (cards.get(key) === card) draw(key, Object.assign(card, next));
  };
  const retries = [...card.retries.values()];
  const repeat = retries.every(Boolean)
    ? async () => {
        change({ busy: true });
        await Promise.allSettled(retries.map((retry) => retry?.()));
        change({ busy: false });
      }
    : undefined;
  const leave = () => {
    if (read) return close(key, card);
    // The heading does not say which one: pressed on another page, it would repeat what is not on it.
    for (const target of card.retries.keys()) card.retries.set(target, undefined);
    change({});
  };

  drawCard(
    cards,
    key,
    card,
    "error",
    read ? (
      <ReadFailureTitle />
    ) : (
      <FailureTitle title={title} error={error} repeatable={Boolean(repeat)} count={card.count} />
    ),
    <>
      <FailureBody
        error={error}
        titled={Boolean(read) || title !== undefined}
        more={description}
        retry={repeat}
        refresh={refresh}
        open={card.open}
        busy={card.busy}
        onOpenChange={(open) => change({ open })}
        onDone={() => close(key, card)}
      />
      {repeat ? <LeavesWithPage onLeave={leave} /> : null}
    </>
  );
}
