import type { Client } from "graphql-ws";
import { setupServer } from "msw/node";
import { waitFor } from "@atlas/vitest-conf";
import {
  createGlazedRunEventSource,
  toRun,
  sessionPath,
  toWebSocketUrl,
} from "./glazedSource";
import { mockGlazedRunEvents } from "./mocks";
import { createRunStore } from "./runStore";

describe("toRun", () => {
  const start = { uid: "u1", instrument_session: "cm12345-1" };

  it("reads a created child with a start document as a running run", () => {
    expect(
      toRun({
        __typename: "ChildCreated",
        sequence: 1,
        key: "u1",
        metadata: { start },
      }),
    ).toEqual({ id: "u1", state: "running", metadata: { start } });
  });

  it.each([
    ["success", "finished"],
    ["abort", "failed"],
    ["fail", "failed"],
  ])(
    "reads a stop document with exit status %s as %s",
    (exit_status, state) => {
      const run = toRun({
        __typename: "ChildMetadataUpdated",
        sequence: 2,
        key: "u1",
        metadata: { start, stop: { uid: "s1", exit_status } },
      });
      expect(run?.state).toBe(state);
    },
  );

  it("ignores children that aren't runs, and other events", () => {
    expect(
      toRun({
        __typename: "ChildCreated",
        sequence: 1,
        key: "primary",
        metadata: {},
      }),
    ).toBeNull();
    expect(toRun({ __typename: "ArrayRef" })).toBeNull();
  });
});

describe("toWebSocketUrl", () => {
  it.each([
    ["/api/glazed", "http://example.com/page", "ws://example.com/api/glazed"],
    ["/api/glazed", "https://example.com/page", "wss://example.com/api/glazed"],
    [
      "https://other.org/graphql",
      "http://example.com",
      "wss://other.org/graphql",
    ],
  ])("makes %s from %s a WebSocket URL", (path, base, expected) => {
    expect(toWebSocketUrl(path, base)).toBe(expected);
  });
});

describe("sessionPath", () => {
  it("puts a session under its proposal, under the instrument", () => {
    expect(sessionPath("i08-1", "cm12345-3")).toBe("i08-1/cm12345/cm12345-3");
  });

  it("names the instrument in lower case, as Tiled does", () => {
    expect(sessionPath("I08-1", "cm12345-3")).toBe("i08-1/cm12345/cm12345-3");
  });
});

describe("createGlazedRunEventSource against a mock Glazed", () => {
  let glazed: ReturnType<typeof mockGlazedRunEvents>;
  const server = setupServer();

  beforeAll(() => server.listen({ onUnhandledFrame: "error" }));
  beforeEach(() => {
    glazed = mockGlazedRunEvents();
    server.use(glazed.handler);
  });
  afterEach(() => server.resetHandlers());
  afterAll(() => server.close());

  function connect() {
    const store = createRunStore(
      createGlazedRunEventSource({
        path: "i08-1/cm12345/cm12345-1",
        url: "http://localhost/api/glazed/subscribe",
        reconnectDelay: 10,
      }),
    );
    const unsubscribe = store.subscribe(() => {});
    return { store, unsubscribe };
  }

  it("follows a run of the session from start to stop", async () => {
    const { store, unsubscribe } = connect();
    await waitFor(() => expect(store.getSnapshot().status).toBe("open"));
    expect(glazed.subscribed()).toEqual([
      { node: "i08-1/cm12345/cm12345-1", start: 1 },
    ]);

    const id = glazed.startRun({ plan_name: "panda_scan", shape: [3, 4] });
    await waitFor(() =>
      expect(store.getSnapshot().latest).toMatchObject({
        id,
        state: "running",
      }),
    );
    expect(store.getSnapshot().latest!.metadata.start.shape).toEqual([3, 4]);

    glazed.stopRun(id, "abort");
    await waitFor(() =>
      expect(store.getSnapshot().latest?.state).toBe("failed"),
    );

    unsubscribe();
    await waitFor(() => expect(glazed.subscriberCount()).toBe(0));
  });

  it("sees runs that started before it connected", async () => {
    const done = glazed.startRun();
    glazed.stopRun(done);
    const running = glazed.startRun();

    const { store, unsubscribe } = connect();

    await waitFor(() =>
      expect(store.getSnapshot().latest).toMatchObject({
        id: running,
        state: "running",
      }),
    );
    expect(store.getSnapshot().runs.get(done)?.state).toBe("finished");
    unsubscribe();
  });

  it("resumes after the stream drops from the sequence after the last it saw", async () => {
    vi.spyOn(console, "warn").mockImplementation(() => {});
    const { store, unsubscribe } = connect();
    const first = glazed.startRun(); // sequence 1
    await waitFor(() => expect(store.getSnapshot().latest?.id).toBe(first));

    glazed.dropSubscriptions();
    // while the stream is down
    glazed.stopRun(first); // sequence 2
    const second = glazed.startRun(); // sequence 3

    await waitFor(() => expect(store.getSnapshot().latest?.id).toBe(second));
    expect(store.getSnapshot().runs.get(first)?.state).toBe("finished");
    expect(glazed.subscribed().map(s => s.start)).toEqual([1, 2]);
    expect(store.getSnapshot().status).toBe("open");
    unsubscribe();
  });
});

describe("createGlazedRunEventSource sequences", () => {
  /** A graphql-ws client the test answers for */
  function fakeClient() {
    const subscriptions: {
      start: number;
      sink: { next: (r: object) => void; complete: () => void };
    }[] = [];
    const client = {
      subscribe: (
        { variables }: { variables: { start: number } },
        sink: (typeof subscriptions)[number]["sink"],
      ) => {
        subscriptions.push({ start: variables.start, sink });
        return () => {};
      },
    } as unknown as Client;
    const latest = () => subscriptions[subscriptions.length - 1].sink;
    const created = (sequence: number, key: string) =>
      latest().next({
        data: {
          nodeEvents: {
            __typename: "ChildCreated",
            sequence,
            key,
            metadata: { start: { uid: key } },
          },
        },
      });
    return { client, subscriptions, latest, created };
  }

  function connect(client: Client) {
    const sink = { run: vi.fn(), status: vi.fn() };
    createGlazedRunEventSource({
      path: "p",
      client,
      reconnectDelay: 0,
    }).connect(sink);
    return sink;
  }

  beforeEach(() => {
    vi.useFakeTimers();
    vi.spyOn(console, "warn").mockImplementation(() => {});
  });
  afterEach(() => vi.useRealTimers());

  it("drops events it has already seen", () => {
    const fake = fakeClient();
    const sink = connect(fake.client);
    fake.created(1, "a");
    fake.created(2, "b");

    fake.latest().complete();
    vi.runAllTimers();
    expect(fake.subscriptions.map(s => s.start)).toEqual([1, 3]);
    fake.created(3, "c");
    fake.created(3, "c"); // delivered twice

    expect(sink.run.mock.calls.map(([run]) => run.id)).toEqual(["a", "b", "c"]);
  });

  it("starts counting again when Tiled's sequence restarts", () => {
    const fake = fakeClient();
    const sink = connect(fake.client);
    fake.created(1, "a");
    fake.created(2, "b");

    fake.latest().complete();
    vi.runAllTimers();
    fake.created(1, "c");
    fake.created(2, "d");

    expect(sink.run.mock.calls.map(([run]) => run.id)).toEqual([
      "a",
      "b",
      "c",
      "d",
    ]);
  });
});
