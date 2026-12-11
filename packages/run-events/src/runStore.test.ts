import { createRunStore } from "./runStore";
import type { Run, RunEventSink, RunEventSource } from "./types";

/** A source the test pushes events through */
function fakeSource() {
  let sink: RunEventSink | null = null;
  const disconnect = vi.fn(() => {
    sink = null;
  });
  const source: RunEventSource = {
    connect: vi.fn((s) => {
      sink = s;
      return disconnect;
    }),
  };
  return {
    source,
    disconnect,
    /** to drive the source */
    emit: (run: Run) => sink!.run(run),
    /** simulate a status change */
    status: (s: Parameters<RunEventSink["status"]>[0]) => sink!.status(s),
  };
}

/** construct a Run event */
const run = (id: string, state: Run["state"] = "running"): Run => ({
  id,
  state,
  metadata: { start: { uid: id } },
});

describe("createRunStore", () => {
  it("connects for the first subscriber and disconnects after the last", () => {
    const { source, disconnect } = fakeSource();
    const store = createRunStore(source);

    const unsubscribe1 = store.subscribe(() => {});
    const unsubscribe2 = store.subscribe(() => {});
    expect(source.connect).toHaveBeenCalledTimes(1);

    unsubscribe1();
    expect(disconnect).not.toHaveBeenCalled();
    unsubscribe2();
    expect(disconnect).toHaveBeenCalledTimes(1);

    store.subscribe(() => {});
    expect(source.connect).toHaveBeenCalledTimes(2);
  });

  it("keeps every transition, however quickly they follow each other", () => {
    const { source, emit } = fakeSource();
    const store = createRunStore(source);
    store.subscribe(() => {});

    emit(run("a"));
    emit(run("a", "finished"));

    expect(store.getSnapshot().latest).toEqual(run("a", "finished"));
  });

  it("makes a new run the latest, but not a change to an older one", () => {
    const { source, emit } = fakeSource();
    const store = createRunStore(source);
    store.subscribe(() => {});

    emit(run("a"));
    emit(run("b"));
    emit(run("a", "failed"));

    const { latest, runs } = store.getSnapshot();
    expect(latest?.id).toBe("b");
    expect(runs.get("a")?.state).toBe("failed");
  });

  it("forgets the oldest runs beyond its history", () => {
    const { source, emit } = fakeSource();
    const store = createRunStore(source, { history: 2 });
    store.subscribe(() => {});

    ["a", "b", "c"].forEach((id) => emit(run(id)));

    expect([...store.getSnapshot().runs.keys()]).toEqual(["b", "c"]);
  });

  it("notifies listeners with a new snapshot only on a change", () => {
    const { source, emit, status } = fakeSource();
    const store = createRunStore(source);
    const listener = vi.fn();
    store.subscribe(listener);

    const before = store.getSnapshot();
    status("open");
    status("open");
    expect(listener).toHaveBeenCalledTimes(1);
    expect(store.getSnapshot()).not.toBe(before);
    expect(store.getSnapshot().status).toBe("open");

    emit(run("a"));
    expect(listener).toHaveBeenCalledTimes(2);
  });

  it("is idle once disconnected, keeping the runs it saw", () => {
    const { source, emit, status } = fakeSource();
    const store = createRunStore(source);
    const unsubscribe = store.subscribe(() => {});
    status("open");
    emit(run("a"));

    unsubscribe();

    expect(store.getSnapshot().status).toBe("idle");
    expect(store.getSnapshot().latest?.id).toBe("a");
  });
});
