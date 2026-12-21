import type {
  ConnectionStatus,
  Run,
  RunEventSink,
  RunEventSource,
} from "./types";

/** Runs remembered besides the latest, so a view of a recent run keeps its state */
const DEFAULT_HISTORY = 20;

export interface RunStoreSnapshot {
  /** The run that most recently started */
  latest: Run | null;
  /** Recent runs by id, the latest included */
  runs: ReadonlyMap<string, Run>;
  status: ConnectionStatus;
}

/**
 * Unsubscribe the listener whose registration returned this function.
 */
type Unsubscribe = () => void;

export interface RunStore {
  /**
   * Registers a listener for changes, connecting to the source for the first
   * one and disconnecting after the last has gone. Returns the unsubscribe
   * function.
   */
  subscribe(listener: () => void): Unsubscribe;
  /** The current state; the same object until something changes */
  getSnapshot(): RunStoreSnapshot;
}

/**
 * Keeps the state of recent runs from every event the source delivers, so
 * that no transition is lost however quickly they follow each other, and
 * anything subscribing later still sees the current state.
 */
export function createRunStore(
  source: RunEventSource,
  { history = DEFAULT_HISTORY }: { history?: number } = {},
): RunStore {
  let snapshot: RunStoreSnapshot = {
    latest: null,
    runs: new Map(),
    status: "idle",
  };
  const listeners = new Set<() => void>();
  let disconnect: (() => void) | null = null;

  function update(next: Partial<RunStoreSnapshot>) {
    snapshot = { ...snapshot, ...next };
    listeners.forEach((listener) => listener());
  }

  const sink: RunEventSink = {
    run(run) {
      const runs = new Map(snapshot.runs);
      const known = runs.has(run.id);
      runs.set(run.id, run);
      // Maps iterate in insertion order, so the first is the oldest
      while (runs.size > history) {
        runs.delete(runs.keys().next().value!);
      }
      // a run already seen is only changing state; it doesn't become the latest
      const latest =
        !known || snapshot.latest?.id === run.id ? run : snapshot.latest;
      update({ runs, latest });
    },
    status(status) {
      if (status !== snapshot.status) update({ status });
    },
  };

  return {
    subscribe(listener) {
      listeners.add(listener);
      disconnect ??= source.connect(sink);
      return () => {
        listeners.delete(listener);
        if (listeners.size === 0) {
          disconnect?.();
          disconnect = null;
          update({ status: "idle" });
        }
      };
    },
    getSnapshot: () => snapshot,
  };
}
