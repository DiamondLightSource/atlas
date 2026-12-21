import { act, renderHook, waitFor } from "@atlas/vitest-conf";
import { InstrumentSessionProvider } from "@atlas/instrument-session";
import { setupServer } from "msw/node";
import React from "react";
import {
  RunEventsProvider,
  RunStoreProvider,
  useLatestRun,
  useRun,
  useRunEventsConnectionStatus,
} from "./hooks";
import { mockGlazedRunEvents } from "./mocks";
import { createRunStore } from "./runStore";
import type { RunEventSink } from "./types";

function setup() {
  let sink: RunEventSink | null = null;
  const store = createRunStore({
    connect: (s) => {
      sink = s;
      return () => {};
    },
  });
  const wrapper = ({ children }: { children: React.ReactNode }) => (
    <RunStoreProvider store={store}>{children}</RunStoreProvider>
  );
  return { wrapper, sink: () => sink! };
}

describe("run event hooks", () => {
  it("follow the latest run through its lifecycle", () => {
    const { wrapper, sink } = setup();
    const { result } = renderHook(() => useLatestRun(), { wrapper });

    // no run yet -> null
    expect(result.current).toBeNull();

    act(() =>
      sink().run({
        id: "a",
        state: "running",
        metadata: { start: { uid: "a" } }, // a start document
      }),
    );

    // latest run not null...
    expect(result.current).not.toBeNull();
    // ... and 'running'
    expect(result.current!.state).toBe("running");

    act(() =>
      sink().run({
        id: "a",
        state: "finished",
        metadata: { start: { uid: "a" } }, // stop document received
      }),
    );

    // run is finished
    expect(result.current!.state).toBe("finished");
  });

  it("see a run that started before they mounted", () => {
    const { wrapper, sink } = setup();
    /* just to set up initial state: */
    renderHook(() => useLatestRun(), { wrapper });
    act(() =>
      sink().run({
        id: "a",
        state: "running",
        metadata: { start: { uid: "a" } },
      }),
    );

    /* the hook under test: useRun rendered after 'a' event registered */
    const { result } = renderHook(() => useRun("a"), { wrapper });

    expect(result.current?.state).toBe("running");
  });

  it("report the connection status", () => {
    const { wrapper, sink } = setup();
    const { result } = renderHook(() => useRunEventsConnectionStatus(), {
      wrapper,
    });

    act(() => sink().status("open"));

    expect(result.current).toBe("open");
  });

  it("need a provider", () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    expect(() => renderHook(() => useLatestRun())).toThrow(
      /inside a RunEventsProvider/,
    );
  });
});

describe("RunEventsProvider", () => {
  const glazed = mockGlazedRunEvents();
  const server = setupServer(glazed.handler);
  beforeAll(() => server.listen({ onUnhandledFrame: "error" }));
  afterAll(() => server.close());

  /** Renders under a session provider offering the given sessions */
  function renderWith(sessions: string[]) {
    return renderHook(() => useLatestRun(), {
      wrapper: ({ children }) => (
        <InstrumentSessionProvider instrument="I08-1" sessions={sessions}>
          <RunEventsProvider url="http://localhost/api/glazed/subscribe">
            {children}
          </RunEventsProvider>
        </InstrumentSessionProvider>
      ),
    });
  }

  beforeEach(() => localStorage.clear());

  it("follows the runs of the session", async () => {
    const { result, unmount } = renderWith(["cm12345-1"]);
    await waitFor(() => expect(glazed.subscriberCount()).toBe(1));
    expect(glazed.subscribed()[0].node).toBe("i08-1/cm12345/cm12345-1");

    const id = glazed.startRun();

    await waitFor(() => expect(result.current?.id).toBe(id));
    unmount();
  });

  it("connects to nothing without a session", () => {
    const before = glazed.subscribed().length;
    const { result } = renderWith([]);
    expect(result.current).toBeNull();
    expect(glazed.subscribed().length).toBe(before);
  });

  it("needs an instrument session provider", () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    expect(() =>
      renderHook(() => useLatestRun(), {
        wrapper: ({ children }) => (
          <RunEventsProvider>{children}</RunEventsProvider>
        ),
      }),
    ).toThrow(/within InstrumentSessionProvider/);
  });
});
