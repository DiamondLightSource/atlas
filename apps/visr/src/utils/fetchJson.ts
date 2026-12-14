/** The server answered 503: the data isn't written yet, try again shortly */
export type NotReady = { notReady: true; retryAfterMs: number };

/** Any other failed answer, with the server's `detail` when it gave one */
export class HttpError extends Error {
  constructor(
    readonly status: number,
    readonly detail: string,
  ) {
    super(detail);
  }
}

/**
 * The JSON at `url`, or NotReady when the server says the data isn't written
 * yet (503, waiting as long as its Retry-After asks, 1 s by default). Any
 * other failure throws, an HttpError for a failed answer.
 */
export async function fetchJson<T>(url: string): Promise<T | NotReady> {
  const resp = await fetch(url);
  if (resp.status === 503) {
    const seconds = Number(resp.headers.get("Retry-After"));
    return {
      notReady: true,
      retryAfterMs:
        (Number.isFinite(seconds) && seconds > 0 ? seconds : 1) * 1000,
    };
  }
  if (!resp.ok) throw new HttpError(resp.status, await errorDetail(resp));
  return await resp.json(); // here we should use zod
}

/** A FastAPI error's `detail` if it is text, else the status text */
async function errorDetail(resp: Response): Promise<string> {
  try {
    const { detail } = await resp.json();
    if (typeof detail === "string") return detail;
  } catch {
    /* not JSON */
  }
  return resp.statusText;
}
