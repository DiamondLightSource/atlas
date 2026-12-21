import React, {
  createContext,
  useContext,
  useMemo,
  useSyncExternalStore,
} from "react";
import { useInstrumentSession } from "@atlas/instrument-session";
import { createGlazedRunEventSource, sessionPath } from "./glazedSource";
import {
  createRunStore,
  type RunStore,
  type RunStoreSnapshot,
} from "./runStore";
import type { ConnectionStatus, Run } from "./types";

const RunStoreContext = createContext<RunStore | null | undefined>(undefined);

/** Before any session is chosen: no runs, and nothing to connect to */
const NO_SESSION: RunStoreSnapshot = {
  latest: null,
  runs: new Map(),
  status: "idle",
};
const noSession: RunStore = {
  subscribe: () => () => {},
  getSnapshot: () => NO_SESSION,
};

/**
 * Follows the runs of the current instrument session, for the hooks below.
 * Must be inside an InstrumentSessionProvider; a change of session starts
 * afresh.
 */
export function RunEventsProvider({
  url,
  children,
}: {
  /** Glazed's subscription endpoint (default /api/glazed/subscribe) */
  url?: string;
  children: React.ReactNode;
}) {
  const { instrument, instrumentSession } = useInstrumentSession();
  // the store connects only once something subscribes to it, so creating one
  // that is thrown away (as in StrictMode) costs nothing
  const store = useMemo(
    () =>
      instrumentSession
        ? createRunStore(
            createGlazedRunEventSource({
              path: sessionPath(instrument, instrumentSession),
              url,
            }),
          )
        : null,
    [instrument, instrumentSession, url],
  );
  return <RunStoreProvider store={store}>{children}</RunStoreProvider>;
}

/** Provides the given store to the hooks below, e.g. one with a fake source in tests */
export function RunStoreProvider({
  store,
  children,
}: {
  store: RunStore | null;
  children: React.ReactNode;
}) {
  return (
    <RunStoreContext.Provider value={store}>
      {children}
    </RunStoreContext.Provider>
  );
}

function useRunStoreSnapshot(): RunStoreSnapshot {
  const store = useContext(RunStoreContext);
  if (store === undefined) {
    throw new Error("Run event hooks must be used inside a RunEventsProvider");
  }
  const { subscribe, getSnapshot } = store ?? noSession;
  return useSyncExternalStore(subscribe, getSnapshot);
}

/** The run that most recently started, or null before any has */
export function useLatestRun(): Run | null {
  return useRunStoreSnapshot().latest;
}

/** The given run, or null if it isn't a recent one */
export function useRun(id: string | null | undefined): Run | null {
  const { runs } = useRunStoreSnapshot();
  return (id && runs.get(id)) || null;
}

/** The state of the connection to Glazed */
export function useRunEventsConnectionStatus(): ConnectionStatus {
  return useRunStoreSnapshot().status;
}
