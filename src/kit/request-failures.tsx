"use client";

import { useEffect } from "react";
import type { MutationCache, QueryCache } from "@tanstack/react-query";

import { reasonOf, reportFailure, sayOnPage, settleFailure, withdrawRetries } from "../lib/failures.js";
import { notify } from "./notify.js";

/**
 * The `meta` of a mutation the kit reports; an app registers it as `mutationMeta` in react-query's `Register`. A type
 * and not an interface: `Register` takes only what fits `Record<string, unknown>`.
 */
export type MutationFailureMeta = {
  /**
   * What did not work, as the failure's heading. A function when it depends on what was sent. An action is known by
   * it: another reason of the same action takes the card's place, and a success takes the card away.
   */
  errorTitle?: string | ((variables: never) => string);
  /**
   * Which row it was done to, for a control that every row of a list has: rows that failed alike share a card, and only
   * a success on the same row takes its failure away.
   */
  errorRow?: (variables: never) => string | number;
  /**
   * The screen says the failure itself: a form's field or bar, a dialog. No toast. An `errorTitle` beside it is the
   * title of a toast the mutation's own `onError` shows, for a success to take away.
   */
  suppressErrorToast?: boolean;
  /**
   * The same request may be sent again without harm: it sets a value on one row, or removes the row, by the row's own
   * id. Not a whole list or document (it would undo what others changed since), not "the current" image or connection
   * (another one by now), not a step, a sync or a message. A dialog or an editor has a button of its own and needs none
   * of this. The toast then offers "Retry" until the reader leaves the page or something else goes through. Without it
   * a failure that got no answer offers to refresh the data and check first.
   */
  retrySafe?: boolean;
};

type MutationCacheConfig = NonNullable<ConstructorParameters<typeof MutationCache>[0]>;
type QueryCacheConfig = NonNullable<ConstructorParameters<typeof QueryCache>[0]>;
type ReadFailure = Parameters<NonNullable<QueryCacheConfig["onError"]>>;

const actionOf = (meta: MutationFailureMeta | undefined, variables: unknown) => ({
  title: typeof meta?.errorTitle === "function" ? meta.errorTitle(variables as never) : meta?.errorTitle,
  row: meta?.errorRow?.(variables as never)
});

/** Retry-safe writes under way, by the page they were sent from, while nothing has gone through since. */
const repeatable = new Map<object, string>();
/** Mutations a card is sending again, by the press of "Retry" that sent them. */
const repeated = new WeakMap<object, object>();

/** A repeat of anything sent earlier could undo what has just gone through. What one press sent leaves each other alone. */
function outdateRepeats(mutation: object) {
  const press = repeated.get(mutation);
  repeated.delete(mutation);
  for (const other of repeatable.keys()) {
    if (!(press && repeated.get(other) === press)) repeatable.delete(other);
  }
  withdrawRetries(press);
}

/**
 * `new MutationCache(mutationFailures)`: every failed mutation is one toast under its
 * `meta.errorTitle`, and the same action succeeding later takes that toast away. A mutation's own
 * `onError` is for rolling back, never for a second toast.
 */
export const mutationFailures: MutationCacheConfig = {
  onMutate: (_variables, mutation) => {
    const meta = mutation.options.meta as MutationFailureMeta | undefined;
    if (meta?.retrySafe) repeatable.set(mutation, window.location.pathname);
  },
  onError: (error, variables, _result, mutation, { client }) => {
    const page = repeatable.get(mutation);
    const press = repeated.get(mutation);
    repeatable.delete(mutation);
    repeated.delete(mutation);
    const meta = mutation.options.meta as MutationFailureMeta | undefined;
    if (meta?.suppressErrorToast) return;
    notify.apiError(error, {
      ...actionOf(meta, variables),
      press,
      // The heading does not say which row it was: on another page a repeat would touch what is not on screen.
      retry:
        page === window.location.pathname
          ? (next) => {
              repeated.set(mutation, next);
              return mutation.execute(variables);
            }
          : undefined,
      refresh: () => client.invalidateQueries()
    });
  },
  onSuccess: (_data, variables, _result, mutation) => {
    const action = actionOf(mutation.options.meta as MutationFailureMeta | undefined, variables);
    if (action.title !== undefined) settleFailure(action);
    outdateRepeats(mutation);
  }
};

/**
 * Marks a failed read as said by the screen itself, so it gets no toast. A screen over several reads passes an array of
 * their errors: all are marked, and the first one is returned, the one to describe.
 */
export function useErrorShown(error: unknown): unknown {
  const errors = (Array.isArray(error) ? error : [error]).filter((one) => one != null);
  const reasons = JSON.stringify(errors.map(reasonOf));
  useEffect(() => {
    const stops = (JSON.parse(reasons) as string[]).map(sayOnPage);
    return () => stops.forEach((stop) => stop());
  }, [reasons]);
  return errors[0];
}

/** Long enough for the screen to draw its own error, too short to notice before the toast. */
const SHOWN_AFTER_MS = 300;

/**
 * `new QueryCache(queryFailures(skip))`: a first load that failed is a toast only when the screen
 * does not say the same itself (`LoadErrorNote`, a `DataTable`, or anything that calls `useErrorShown`).
 * The reads of a page that failed alike share one card with one "Retry"; it leaves with the last of
 * them, or with the page. A refetch that failed keeps the old data on screen and says nothing.
 */
export function queryFailures(skip?: (...failure: ReadFailure) => boolean): QueryCacheConfig {
  return {
    onError: (error, query) => {
      const failure = { read: true, row: query.queryHash } as const;
      if (query.state.data !== undefined || query.meta?.suppressErrorToast || skip?.(error, query)) {
        // Not for a toast, and what this read failed with before is over.
        settleFailure(failure);
        return;
      }
      const failed = () => query.isActive() && query.state.status === "error";
      setTimeout(() => {
        // Read again by now, or the reader has left the screen.
        if (!failed() || query.state.error !== error) return;
        reportFailure({
          ...failure,
          error,
          retry: () => (failed() ? query.fetch() : settleFailure(failure))
        });
      }, SHOWN_AFTER_MS);
    },
    onSuccess: (_data, query) => settleFailure({ read: true, row: query.queryHash })
  };
}
