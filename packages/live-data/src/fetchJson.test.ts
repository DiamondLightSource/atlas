import { http, HttpResponse } from "msw/http";
import { setupServer } from "msw/node";
import { fetchJson, NotReadyError } from "./fetchJson";

const URL = "http://localhost/api/data";
const server = setupServer();

beforeAll(() => server.listen({ onUnhandledFrame: "error" }));
afterEach(() => server.resetHandlers());
afterAll(() => server.close());

describe("fetchJson", () => {
  it("returns the JSON", async () => {
    server.use(http.get(URL, () => HttpResponse.json({ a: 1 })));
    await expect(fetchJson(URL)).resolves.toEqual({ a: 1 });
  });

  it.each([
    ["2", 2000],
    ["0.05", 50],
    [null, 1000],
    ["soon", 1000],
  ])("throws NotReadyError on 503 with Retry-After %s", async (header, ms) => {
    server.use(
      http.get(
        URL,
        () =>
          new HttpResponse(null, {
            status: 503,
            headers: header === null ? {} : { "Retry-After": header },
          }),
      ),
    );
    const err = (await fetchJson(URL).catch(
      (e: unknown) => e,
    )) as NotReadyError;
    expect(err).toBeInstanceOf(NotReadyError);
    expect(err.retryAfterMs).toBe(ms);
  });

  it("throws on any other failure", async () => {
    server.use(http.get(URL, () => new HttpResponse(null, { status: 404 })));
    const err = (await fetchJson(URL).catch(
      (e: unknown) => e,
    )) as NotReadyError;
    expect(err).not.toBeInstanceOf(NotReadyError);
    expect(err.message).toMatch(/404/);
  });
});
