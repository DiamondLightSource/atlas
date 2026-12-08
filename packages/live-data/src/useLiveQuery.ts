import {
  hashKey,
  useQuery,
  useQueryClient,
  type QueryKey,
  type UseQueryOptions,
  type UseQueryResult,
} from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { NotReadyError } from "./fetchJson";

/** Polls per second while live: 2 Hz */
export const DEFAULT_INTERVAL_MS = 500;

/** Retries of a fetch the server isn't ready for, before giving up on it */
export const DEFAULT_NOT_READY_RETRIES = 10;

/**
 * Where the data is relative to its source:
 * - `idle`: not fetched (the query is disabled)
 * - `live`: the source is changing, and the data is polled
 * - `settling`: the source has stopped changing; fetching its final state
 * - `settled`: the data is the source's final state
 * - `incomplete`: the final state couldn't be fetched; the data (if any) is
 *   from before
 */
export type LivePhase = "idle" | "live" | "settling" | "settled" | "incomplete";

export type UseLiveQueryOptions<
  TQueryFnData,
  TData = TQueryFnData,
  TQueryKey extends QueryKey = QueryKey,
> = Omit<
  UseQueryOptions<TQueryFnData, Error, TData, TQueryKey>,
  "refetchInterval"
> & {
  /** Whether the source is changing (e.g. its run is running), so to poll it */
  live: boolean;
  /** Milliseconds between polls while live */
  interval?: number;
  /** Retries of a fetch that threw NotReadyError (other errors aren't retried) */
  notReadyRetries?: number;
};

export type UseLiveQueryResult<TData> = UseQueryResult<TData, Error> & {
  phase: LivePhase;
};

/** Where a query's key stands: whether it was live, and when it stopped */
type Tracked = { key: string; live: boolean; endedAt: number | null };

/**
 * A query polled while `live`, and fetched once more when `live` turns false,
 * for the source's final state. A fetch that throws NotReadyError (see
 * fetchJson) is retried after the delay it carries.
 *
 * Polls never overlap: one that is due while the previous is still running
 * (or retrying) is skipped. Data of a source that isn't live is never stale,
 * so it isn't refetched until invalidated.
 *
 * Key the query by whatever identifies the source (e.g. the run's id) and by
 * how it's fetched, so that components showing the same data share its polls.
 */
export function useLiveQuery<
  TQueryFnData,
  TData = TQueryFnData,
  TQueryKey extends QueryKey = QueryKey,
>({
  live,
  interval = DEFAULT_INTERVAL_MS,
  notReadyRetries = DEFAULT_NOT_READY_RETRIES,
  ...options
}: UseLiveQueryOptions<
  TQueryFnData,
  TData,
  TQueryKey
>): UseLiveQueryResult<TData> {
  const queryClient = useQueryClient();
  const key = hashKey(options.queryKey);

  // When `live` last turned false for this key, updated while rendering so
  // that no render sees the end without it
  const [tracked, setTracked] = useState<Tracked>({ key, live, endedAt: null });
  if (tracked.key !== key || tracked.live !== live) {
    const sameKey = tracked.key === key;
    setTracked({
      key,
      live,
      endedAt:
        sameKey && tracked.live && !live
          ? Date.now()
          : sameKey
            ? tracked.endedAt
            : null,
    });
  }
  const endedAt = tracked.key === key ? tracked.endedAt : null;

  const query = useQuery<TQueryFnData, Error, TData, TQueryKey>({
    staleTime: live ? 0 : Infinity,
    retry: (failures, error) =>
      error instanceof NotReadyError && failures < notReadyRetries,
    retryDelay: (failures, error) =>
      error instanceof NotReadyError
        ? error.retryAfterMs
        : Math.min(1000 * 2 ** failures, 30_000),
    ...options,
    refetchInterval: live ? interval : false,
  });

  // The final fetch. Invalidating cancels a poll still in flight, which may
  // have been answered from before the end, and resolves once the fetch (and
  // its retries) are done.
  const [finished, setFinished] = useState<Tracked | null>(null);
  const { queryKey } = options;
  useEffect(() => {
    if (endedAt === null) return;
    let current = true;
    void queryClient
      .invalidateQueries({ queryKey, exact: true })
      .then(() => current && setFinished({ key, live: false, endedAt }));
    return () => {
      current = false;
    };
    // queryKey is represented by its hash, key
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [endedAt, key, queryClient]);
  const finalFetchPending =
    endedAt !== null && (finished?.key !== key || finished.endedAt !== endedAt);

  return Object.assign(query, {
    phase: phaseOf(query, live, finalFetchPending),
  });
}

function phaseOf(
  query: UseQueryResult<unknown, Error>,
  live: boolean,
  finalFetchPending: boolean,
): LivePhase {
  if (query.status === "pending" && query.fetchStatus === "idle") return "idle";
  if (live) return "live";
  // a source never seen live is settled by its first fetch
  if (finalFetchPending || query.fetchStatus === "fetching") return "settling";
  if (query.status === "error") return "incomplete";
  return query.status === "success" ? "settled" : "settling";
}
