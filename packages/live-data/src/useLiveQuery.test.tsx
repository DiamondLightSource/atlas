import { renderHook, waitFor } from "@atlas/vitest-conf";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { delay } from "msw";
import { http, HttpResponse } from "msw/http";
import { setupServer } from "msw/node";
import React from "react";
import { fetchJson } from "./fetchJson";
import { useLiveQuery, type LivePhase } from "./useLiveQuery";

const URL = "http://localhost/api/data/:run";

/** A data endpoint whose answer is the number of points written so far */
function mockData() {
  let points = 0;
  let inFlight = 0;
  let maxInFlight = 0;
  let requests = 0;
  /** What the next requests answer instead of the points */
  let override: (() => Response) | null = null;
  let latency = 0;
  const handler = http.get(URL, async () => {
    requests++;
    inFlight++;
    maxInFlight = Math.max(maxInFlight, inFlight);
    await delay(latency);
    inFlight--;
    return override?.() ?? HttpResponse.json({ points });
  });
  return {
    handler,
    write: (n = 1) => (points += n),
    requests: () => requests,
    maxInFlight: () => maxInFlight,
    respondWith: (r: (() => Response) | null) => (override = r),
    setLatency: (ms: number) => (latency = ms),
  };
}

const notReady = () =>
  new HttpResponse(null, { status: 503, headers: { "Retry-After": "0.02" } });

let data: ReturnType<typeof mockData>;
const server = setupServer();

beforeAll(() => server.listen({ onUnhandledFrame: "error" }));
beforeEach(() => {
  data = mockData();
  server.use(data.handler);
});
afterEach(() => server.resetHandlers());
afterAll(() => server.close());

function renderLive(initial: { live: boolean; run?: string | null }) {
  const client = new QueryClient();
  const wrapper = ({ children }: { children: React.ReactNode }) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  );
  return renderHook(
    ({ live, run = "r1" }: { live: boolean; run?: string | null }) =>
      useLiveQuery({
        queryKey: ["data", run],
        queryFn: ({ signal }) =>
          fetchJson<{ points: number }>(`http://localhost/api/data/${run}`, {
            signal,
          }),
        enabled: !!run,
        live,
        interval: 20,
      }),
    { wrapper, initialProps: initial },
  );
}

const sleep = (ms: number) => new Promise(r => setTimeout(r, ms));

describe("useLiveQuery", () => {
  it("polls while live", async () => {
    const { result } = renderLive({ live: true });
    await waitFor(() => expect(result.current.data).toEqual({ points: 0 }));
    expect(result.current.phase).toBe<LivePhase>("live");

    data.write(3);

    await waitFor(() => expect(result.current.data).toEqual({ points: 3 }));
    expect(data.requests()).toBeGreaterThan(1);
  });

  it("fetches the final state once when no longer live, then stops", async () => {
    const { result, rerender } = renderLive({ live: true });
    await waitFor(() => expect(result.current.data).toBeDefined());

    data.write(5);
    rerender({ live: false });
    expect(result.current.phase).toBe<LivePhase>("settling");

    await waitFor(() =>
      expect(result.current.phase).toBe<LivePhase>("settled"),
    );
    expect(result.current.data).toEqual({ points: 5 });

    const requests = data.requests();
    await sleep(100);
    expect(data.requests()).toBe(requests);
  });

  it("retries the final fetch while the server isn't ready", async () => {
    const { result, rerender } = renderLive({ live: true });
    await waitFor(() => expect(result.current.data).toBeDefined());

    data.respondWith(notReady);
    rerender({ live: false });
    await sleep(80);
    expect(result.current.phase).toBe<LivePhase>("settling");

    data.write(2);
    data.respondWith(null);
    await waitFor(() =>
      expect(result.current.phase).toBe<LivePhase>("settled"),
    );
    expect(result.current.data).toEqual({ points: 2 });
  });

  it("is incomplete when the final fetch fails, keeping the data from before", async () => {
    const { result, rerender } = renderLive({ live: true });
    await waitFor(() => expect(result.current.data).toEqual({ points: 0 }));

    data.respondWith(() => new HttpResponse(null, { status: 500 }));
    rerender({ live: false });

    await waitFor(() =>
      expect(result.current.phase).toBe<LivePhase>("incomplete"),
    );
    expect(result.current.data).toEqual({ points: 0 });
  });

  it("fetches once, without polling, a source it never saw live", async () => {
    data.write(7);
    const { result } = renderLive({ live: false });

    await waitFor(() =>
      expect(result.current.phase).toBe<LivePhase>("settled"),
    );
    expect(result.current.data).toEqual({ points: 7 });
    await sleep(100);
    expect(data.requests()).toBe(1);
  });

  it("never overlaps polls when the server is slower than the interval", async () => {
    data.setLatency(60);
    const { result } = renderLive({ live: true });

    await sleep(300);

    expect(data.requests()).toBeGreaterThan(1);
    expect(data.maxInFlight()).toBe(1);
    expect(result.current.phase).toBe<LivePhase>("live");
  });

  it("is idle while disabled", () => {
    const { result } = renderLive({ live: false, run: null });
    expect(result.current.phase).toBe<LivePhase>("idle");
    expect(data.requests()).toBe(0);
  });

  it("starts afresh for another source", async () => {
    const { result, rerender } = renderLive({ live: true, run: "r1" });
    await waitFor(() => expect(result.current.data).toBeDefined());
    rerender({ live: false, run: "r1" });
    await waitFor(() =>
      expect(result.current.phase).toBe<LivePhase>("settled"),
    );

    rerender({ live: true, run: "r2" });

    expect(result.current.phase).toBe<LivePhase>("live");
    await waitFor(() => expect(result.current.data).toBeDefined());
  });
});
