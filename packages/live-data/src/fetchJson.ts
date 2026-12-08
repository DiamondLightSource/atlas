/** Seconds to wait when the server says it isn't ready but not for how long */
const DEFAULT_RETRY_AFTER_S = 1;

/**
 * The server isn't ready with the data yet (e.g. Tiled is behind the
 * detector): try again after `retryAfterMs`
 */
export class NotReadyError extends Error {
  constructor(public readonly retryAfterMs: number) {
    super(`Data not ready, retry after ${retryAfterMs} ms`);
    this.name = "NotReadyError";
  }
}

/** HTTP statuses meaning the data isn't there yet rather than the request is wrong */
const NOT_READY_STATUSES = new Set([503]);

/**
 * The JSON at `url`. Throws NotReadyError when the server answers 503,
 * waiting as long as its Retry-After asks, and an Error on any other failure.
 */
export async function fetchJson<T>(
  url: string,
  init?: RequestInit,
): Promise<T> {
  const resp = await fetch(url, init);
  if (NOT_READY_STATUSES.has(resp.status)) {
    const seconds = Number(resp.headers.get("Retry-After"));
    throw new NotReadyError(
      (Number.isFinite(seconds) && seconds > 0
        ? seconds
        : DEFAULT_RETRY_AFTER_S) * 1000,
    );
  }
  if (!resp.ok) {
    throw new Error(`${url}: ${resp.status} ${resp.statusText}`);
  }
  return (await resp.json()) as T;
}
