import { FailureBody, FailureTitle, LeavesWithPage, ReadFailureTitle } from "./FailureToast.js";
import { drawCard, hideCard, type Card } from "./toasts.js";

export interface FailureOptions {
  /** What did not work. Left out, the reason is the heading. */
  title?: string;
  /** More to say under the reason: the steps that come first. */
  description?: string;
  /** Which row it did not work on, for a control that every row of a list has: the mutation's `meta.errorRow`. */
  row?: string | number;
  /** @internal Sends the same request again. What comes of it is reported or settled by the cache that sent it. */
  retry?: (press: object) => Promise<unknown> | void;
  /** @internal The press of "Retry" that sent it again: what one press sends stays on offer together. */
  press?: object;
  /** @internal Reads the screen's data again: offered where the failure means that what is on screen may be stale. */
  refresh?: () => unknown;
}

export interface Failure extends FailureOptions {
  error: unknown;
  /** A first load of the page: the kit words the heading, and the card leaves with the page. */
  read?: true;
}

/** An action is known by its title. */
interface Action {
  read?: true;
  title?: string;
  row?: string | number;
}

/** The failures of one action for one reason. */
interface FailureCard extends Card {
  action: string;
  /** By row, the latest last: the details are about that one. */
  failures: Map<Failure["row"], Failure>;
  count: number;
  open: boolean;
  busy: boolean;
}

const cards = new Map<string, FailureCard>();
/** Reasons the page says by itself right now, and in how many places. */
const onPage = new Map<string, number>();

/** A server may give one text to different refusals, so the status counts too. */
export const reasonOf = (error: unknown) =>
  `${(error as { status?: number } | null)?.status ?? ""} ${error instanceof Error ? error.message : String(error)}`;
const actionOf = ({ read, title = "" }: Action) => (read ? "read" : `action ${title}`);
const readKey = (reason: string) => `read\n${reason}`;

/** One failure is one card; the same one again counts up. */
export function reportFailure(failure: Failure) {
  const { error, read, title, row } = failure;
  // Called off by the reader or by the screen: nothing failed.
  if (error instanceof Error && error.name === "AbortError") return;
  const action = actionOf(failure);
  const key = `${action}\n${reasonOf(error)}`;
  // Refused for another reason now: the old card is out of date. An untitled action is not known by anything.
  if (read || title !== undefined) {
    for (const [other, card] of cards) if (other !== key && card.action === action) drop(other, card, row);
  }
  const card: FailureCard = cards.get(key) ?? { action, failures: new Map(), count: 0, open: false, busy: false };
  card.count += 1;
  card.failures.delete(row);
  card.failures.set(row, failure);
  draw(key, card);
}

/** The action has worked since: off its card. Without a `row`, on whatever row it was. */
export function settleFailure(done: Action) {
  const action = actionOf(done);
  for (const [key, card] of cards) {
    if (card.action !== action) continue;
    if (done.row === undefined) close(key, card);
    else drop(key, card, done.row);
  }
}

/** Something else has gone through, or the reader has left the page: a repeat could undo it, or touch what is not on screen. */
export function withdrawRetries(except?: object) {
  for (const [key, card] of cards) {
    const offered = [...card.failures.values()].filter(
      ({ read, retry, press }) => !read && retry && !(except && press === except)
    );
    if (offered.length === 0) continue;
    for (const failure of offered) failure.retry = undefined;
    draw(key, card);
  }
}

/**
 * The page says a failure of its own until the returned function is called. An outage fails every read of a page at
 * once: while one place says it, the reads that failed the same way are silent, and when it stops saying it (its
 * retry, usually) they are asked again along with it.
 */
export function sayOnPage(reason: string) {
  const key = readKey(reason);
  onPage.set(reason, (onPage.get(reason) ?? 0) + 1);
  const toasted = cards.get(key);
  if (toasted) draw(key, toasted);
  return () => {
    const places = onPage.get(reason)! - 1;
    if (places > 0) {
      onPage.set(reason, places);
      return;
    }
    onPage.delete(reason);
    // Once the page has settled: a reader who left it took its reads along.
    setTimeout(() => {
      const silent = cards.get(key);
      if (!silent || onPage.has(reason)) return;
      close(key, silent);
      for (const { retry } of silent.failures.values()) void Promise.resolve(retry?.({})).catch(() => {});
    });
  };
}

/** Takes one failure off its card; the last one takes the card along. */
function drop(key: string, card: FailureCard, row: Failure["row"]) {
  if (!card.failures.delete(row)) return;
  card.count = card.failures.size;
  if (card.count > 0) draw(key, card);
  else close(key, card);
}

function close(key: string, card: FailureCard) {
  cards.delete(key);
  hideCard(card);
}

function draw(key: string, card: FailureCard) {
  const failures = [...card.failures.values()];
  const { error, title, description, read, refresh } = failures.at(-1)!;
  if (read && onPage.has(reasonOf(error))) {
    cards.set(key, card);
    hideCard(card);
    return;
  }

  const change = (next: Partial<FailureCard>) => {
    // It may have been closed, or have worked, meanwhile.
    if (cards.get(key) === card) draw(key, Object.assign(card, next));
  };
  const retries = failures.flatMap(({ retry }) => retry ?? []);
  const repeat =
    retries.length > 0
      ? async () => {
          const press = {};
          for (const failure of failures) failure.press = press;
          change({ busy: true });
          await Promise.allSettled(retries.map((retry) => retry(press)));
          change({ busy: false });
        }
      : undefined;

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
      {repeat ? <LeavesWithPage onLeave={read ? () => close(key, card) : () => withdrawRetries()} /> : null}
    </>
  );
}
