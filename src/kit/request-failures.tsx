"use client";

import { useEffect } from "react";
import type { MutationCache, Query, QueryCache } from "@tanstack/react-query";

import { dismissCard } from "../lib/toasts.js";
import { LeavesWithPage, ReadFailureTitle } from "./FailureToast.js";
import { notify, showFailure } from "./notify.js";

/**
 * The `meta` of a mutation the kit reports; an app registers it as `mutationMeta` in react-query's `Register`. A type
 * and not an interface: `Register` takes only what fits `Record<string, unknown>`.
 */
export type MutationFailureMeta = {
  /** What did not work, as the failure's heading. A function when it depends on what was sent. */
  errorTitle?: string | ((variables: never) => string);
  /** The screen says the failure itself: a form's field or bar, a dialog. No toast. */
  suppressErrorToast?: boolean;
  /**
   * Sending the same request again is harmless: every call in it sets values (or deletes), none
   * creates or triggers anything. Only then does a failure without an answer offer "Retry"; any other
   * offers to refresh the data and check first.
   */
  retrySafe?: boolean;
};

type MutationCacheConfig = NonNullable<ConstructorParameters<typeof MutationCache>[0]>;
type QueryCacheConfig = NonNullable<ConstructorParameters<typeof QueryCache>[0]>;

const titleOf = (meta: MutationFailureMeta | undefined, variables: unknown) =>
  typeof meta?.errorTitle === "function" ? meta.errorTitle(variables as never) : meta?.errorTitle;

/**
 * `new MutationCache(mutationFailures)`: every failed mutation is one toast under its
 * `meta.errorTitle`, and the same action succeeding later takes that toast away. A mutation's own
 * `onError` is for rolling back, never for a second toast.
 */
export const mutationFailures: MutationCacheConfig = {
  onError: (error, variables, _result, mutation, { client }) => {
    const meta = mutation.options.meta as MutationFailureMeta | undefined;
    if (meta?.suppressErrorToast) return;
    notify.apiError(error, {
      title: titleOf(meta, variables),
      retry: meta?.retrySafe ? () => mutation.execute(variables) : undefined,
      refresh: () => client.invalidateQueries()
    });
  },
  onSuccess: (_data, variables, _result, mutation) => {
    const title = titleOf(mutation.options.meta as MutationFailureMeta | undefined, variables);
    if (title) notify.dismissFailures(title);
  }
};

/** Errors a screen shows in place of its data. */
const shown = new WeakSet<object>();

/**
 * Marks a failed read as said by the screen itself, so it gets no toast. A screen over several reads passes an array of
 * their errors: all are marked, and the first one is returned, the one to describe.
 */
export function useErrorShown(error: unknown): unknown {
  const errors: unknown[] = Array.isArray(error) ? error : [error];
  useEffect(() => {
    for (const one of errors) if (typeof one === "object" && one !== null) shown.add(one);
  });
  return errors.find((one) => one != null);
}

/** Long enough for the screen to draw its own error, too short to notice before the toast. */
const SHOWN_AFTER_MS = 300;
const READS = "failure\nreads";
const failedReads = new Set<Query<unknown, unknown, unknown>>();

/**
 * `new QueryCache(queryFailures(skip))`: a first load that failed is a toast only when the screen
 * does not say it itself (`LoadErrorNote`, a `DataTable`, or anything that calls `useErrorShown`).
 * All the failed reads of a page share one card with one "Retry"; it leaves with the last of them, or
 * with the page. A refetch that failed keeps the old data on screen and says nothing.
 */
export function queryFailures(
  skip?: (error: unknown, query: Query<unknown, unknown, unknown>) => boolean
): QueryCacheConfig {
  return {
    onError: (error, query) => {
      const read = query as unknown as Query<unknown, unknown, unknown>;
      if (query.state.data !== undefined || query.meta?.suppressErrorToast || skip?.(error, read)) return;
      setTimeout(() => {
        // The screen says it, or the reader has left it.
        if (shown.has(error as object) || !query.isActive()) return;
        failedReads.add(read);
        showReadFailure(error);
      }, SHOWN_AFTER_MS);
    },
    onSuccess: (_data, query) => {
      if (failedReads.delete(query as unknown as Query<unknown, unknown, unknown>) && failedReads.size === 0) {
        dismissCard(READS);
      }
    }
  };
}

function showReadFailure(error: unknown) {
  const leave = () => {
    failedReads.clear();
    dismissCard(READS);
  };
  showFailure(error, {
    key: READS,
    titled: true,
    heading: () => <ReadFailureTitle />,
    retry: () => Promise.all([...failedReads].map((query) => query.fetch())),
    // A read that failed again reports itself through the cache, onto this card.
    onRetryFailed: () => {},
    footer: <LeavesWithPage onLeave={leave} />
  });
}
