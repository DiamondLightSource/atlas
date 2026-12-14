import type { Dispatch, SetStateAction } from "react";
import type { ScanStatus } from "../components/scanStatus";

/** What one poll got: the data, a failure, or the wait the server asked for */
export type PollResult = "done" | "error" | { retryAfterMs: number };

/** Polls while a scan runs */
export const POLL_INTERVAL_MS = 500; // 2 Hz

/** Tries for the final data of a scan, when a 503 isn't followed by another poll */
export const FINAL_POLL_ATTEMPTS = 10;

type Options = {
  /** Whether the scan is still running */
  running: boolean;
  setStatus: Dispatch<SetStateAction<ScanStatus | null>>;
  /** Poll at once as well as on each interval while running */
  immediate?: boolean;
};

/**
 * Polls a scan's data with `poll`: every POLL_INTERVAL_MS while it runs, else
 * once more for its last points, retrying while the server isn't ready, and
 * sets the status that last poll ends in. `poll` is given a check for whether
 * polling has stopped since, to drop late answers. Returns the function that
 * stops polling, for an effect's cleanup.
 */
export function pollScan(
  poll: (cancelled: () => boolean) => Promise<PollResult>,
  { running, setStatus, immediate = false }: Options,
): () => void {
  let cancelled = false;
  const isCancelled = () => cancelled;
  let interval: ReturnType<typeof setInterval> | null = null;

  /** The last poll after a scan ends: no later poll will follow a 503, so retry */
  async function finalPoll() {
    // a failed scan stays "failed", whatever its last points do
    const settle = (next: ScanStatus) =>
      setStatus(current => (current === "failed" ? current : next));
    for (
      let attempt = 0;
      attempt < FINAL_POLL_ATTEMPTS && !cancelled;
      attempt++
    ) {
      const result = await poll(isCancelled);
      if (cancelled) return;
      if (result === "done") return settle("complete");
      if (result === "error") return settle("lastPointsMissing");
      settle("loadingLastPoints");
      await new Promise(resolve => setTimeout(resolve, result.retryAfterMs));
    }
    if (!cancelled) settle("lastPointsMissing");
  }

  if (running) {
    if (immediate) void poll(isCancelled);
    interval = setInterval(() => void poll(isCancelled), POLL_INTERVAL_MS);
  } else {
    // The scan has ended: poll once more for its last points. (The previous
    // polling has already been stopped, so this can't depend on it.)
    void finalPoll();
  }

  return () => {
    cancelled = true;
    if (interval) clearInterval(interval);
  };
}
