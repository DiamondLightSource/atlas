# `@atlas/live-data`

Data polled while its source is changing, then fetched once more for its final
state. Built on [`@tanstack/react-query`](https://tanstack.com/query), so it needs
a `QueryClientProvider` at the application root.

It doesn't know what makes a source live: pass `live` from wherever that's known,
e.g. a run's state from [`@atlas/run-events`](../run-events/README.md). The
consumer sets the endpoint, since only it knows how the data should be served.

## `useLiveQuery`

Takes `useQuery`'s options (all but `refetchInterval`) plus:

- `live`: whether to poll
- `interval`: milliseconds between polls (500)
- `notReadyRetries`: retries of a fetch that threw `NotReadyError` (10)

and returns `useQuery`'s result plus `phase`:

| phase        | meaning                                                        |
| ------------ | -------------------------------------------------------------- |
| `idle`       | disabled                                                       |
| `live`       | polling                                                        |
| `settling`   | no longer live; fetching the final state (or waiting on a 503) |
| `settled`    | the data is the final state                                    |
| `incomplete` | the final fetch failed; the data, if any, is from before       |

- Polls never overlap: one due while the last is still running is skipped.
- When `live` turns false, a poll still in flight is cancelled and the data
  fetched again.
- A source never seen live (a page opened after its run ended) is fetched once.
- Components using the same `queryKey` share one poll.

`fetchJson(url, init)` throws `NotReadyError` on a 503, carrying the
`Retry-After` delay, which `useLiveQuery` waits before retrying.

## With run events

```tsx
import { useLatestRun } from "@atlas/run-events";
import { fetchJson, useLiveQuery } from "@atlas/live-data";
import { keepPreviousData } from "@tanstack/react-query";

function useMapData() {
  const run = useLatestRun();
  return useLiveQuery({
    queryKey: ["map", run?.id],
    queryFn: ({ signal }) =>
      fetchJson<MapData>(`/api/data/map/${run!.id}`, { signal }),
    enabled: !!run,
    live: run?.state === "running",
    placeholderData: keepPreviousData,
  });
}
```

Put everything that changes the answer in the key (e.g. a rendering option:
`["map", run.id, kind]`) and derive views of it with `select` or `useMemo`.
