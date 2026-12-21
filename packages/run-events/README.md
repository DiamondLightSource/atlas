# `@atlas/run-events`

The runs (scans) of an instrument session as they start and end, from Glazed's
subscription to the session's container in Tiled. That's all: it doesn't list a
session's past runs, nor fetch or follow any run's data.

- Runs are the children of the session container, `{instrument}/{proposal}/{session}`,
  the instrument in lower case (see `sessionPath`). A run is a child created with a start document;
  it's `finished` or `failed` once a stop document is added to its metadata.
- The subscription replays every event Tiled's streaming cache still holds, so
  runs that started before the page opened are seen too.
- If the stream drops, it resubscribes (with backoff) from the sequence after the
  last event it saw, so nothing is missed while the cache holds it, and nothing is
  seen twice.

## Use

```tsx
import { InstrumentSessionProvider } from "@atlas/instrument-session";
import { RunEventsProvider, useLatestRun } from "@atlas/run-events";

<InstrumentSessionProvider instrument="I08-1">
  <RunEventsProvider>
    <App />
  </RunEventsProvider>
</InstrumentSessionProvider>;

function Status() {
  const run = useLatestRun(); // { id, state, metadata: { start, stop } } or null
  // ...
}
```

- `useLatestRun()`: the run that most recently started
- `useRun(id)`: a recent run by its key
- `useRunEventsConnectionStatus()`: `idle`, `connecting`, `open` or `error` (resubscribing)

The provider connects once a hook first uses it, to `/api/glazed/subscribe` by
default (`url` to change it). It follows the session chosen in the enclosing
`InstrumentSessionProvider` (which it must be inside), and starts afresh when that
changes. Until a session is chosen the hooks report nothing.

## Mocking

`@atlas/run-events/mocks` mocks Glazed's subscription for MSW (v3), replaying
from the sequence asked for like Tiled:

```ts
import { mockGlazedRunEvents } from "@atlas/run-events/mocks";

const glazed = mockGlazedRunEvents(); // matches */api/glazed/subscribe
const worker = setupWorker(glazed.handler, ...handlers);

const id = glazed.startRun({ plan_name: "panda_scan", shape: [10, 10] });
glazed.stopRun(id); // or stopRun(id, "abort")
```

## Limitations

- Runs older than Tiled's streaming cache aren't replayed. A list of a session's
  runs should come from a query.
- A metadata update is taken to carry the run's whole metadata, not a patch.
