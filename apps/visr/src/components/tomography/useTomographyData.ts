import { useInstrumentSession } from "@atlas/app-shell";
import { useEffect, useRef, useState } from "react";
import { scanEventSource } from "../../hooks/scanEvents";
import { proposalAndSession } from "../../utils/common";
import { fetchJson, HttpError, type NotReady } from "../../utils/fetchJson";
import { pollScan, type PollResult } from "../../utils/pollScan";
import type { ScanStatus } from "../scanStatus";
import { TILED_BEAMLINE } from "./TomographyPlots";

type AngleSource = "readback" | "setpoint" | "readback+setpoint" | null;

/** Return type of `/api/data/tomography/summary` */
export type TomographySummary = {
  path: string;
  tomography_group: string | null;
  darks_uid: string | null;
  flats_uid: string | null;
  image_data_key: string;
  rotation_angle_key: string | null;
  /** Frames received so far */
  n_projections: number;
  /** Frames the scan will take, if known */
  n_expected: number | null;
  /** One per frame so far, degrees */
  angles: (number | null)[];
  angle_source: AngleSource;
  n_angles_recorded: number | null;
  /** [rows, columns] of the detector */
  frame_shape: [number, number] | null;
  /** Stop document present */
  finished: boolean;
  exit_status: string | null;
  exposure: number | null;
  calibration: Record<
    "dark" | "flat",
    { uid: string; n_frames: number; exposure: number | null }
  > | null;
  /** Why the darks/flats can't be used */
  calibration_error: string | null;
};

/** Return type of `/api/data/tomography/sinogram` */
export type Sinogram = {
  row: number;
  /** One per sinogram row (averaged when binned) */
  angles: (number | null)[];
  angle_source: AngleSource;
  n_angles_recorded: number | null;
  n_projections: number;
  n_expected: number | null;
  /** Detector columns per sinogram column */
  binning: number;
  /** Projections per sinogram row */
  row_binning: number;
  /** Rows are projections, columns detector columns */
  sinogram: (number | null)[][];
};

/** Longest side of the sinogram Tiled bins down to */
export const SINOGRAM_SIZE = 512;

/** Tries for a run's start document, which may reach Tiled after its event */
const METADATA_ATTEMPTS = 10;
const METADATA_RETRY_MS = 500;

/** A projections run being shown */
type Run = { uuid: string; path: string };

/** The catalog path of run `uuid` in an instrument session, or null if it doesn't parse */
export function runPath(
  instrumentSession: string | null,
  uuid: string,
): string | null {
  const parsed = proposalAndSession(instrumentSession);
  if (!parsed) return null;
  return `${TILED_BEAMLINE}/${parsed.proposal}/${parsed.session}/${uuid}`;
}

/**
 * The `image_type` of the run at `path` ("dark", "flat" or "projection"), or
 * null if it has none or can't be read. Retried while the run isn't in Tiled
 * yet.
 */
async function imageTypeOf(
  path: string,
  cancelled: () => boolean,
): Promise<string | null> {
  for (let attempt = 0; attempt < METADATA_ATTEMPTS; attempt++) {
    let wait = METADATA_RETRY_MS;
    try {
      const resp = await fetchJson<{
        data: { attributes: { metadata: { start?: { image_type?: string } } } };
      }>(`/api/data/metadata/${path}`);
      if (!("notReady" in resp)) {
        return resp.data.attributes.metadata.start?.image_type ?? null;
      }
      wait = resp.retryAfterMs;
    } catch (err) {
      if (!(err instanceof HttpError && err.status === 404)) {
        console.error(`Can't read the start document of ${path}:`, err);
        return null;
      }
    }
    await new Promise(resolve => setTimeout(resolve, wait));
    if (cancelled()) return null;
  }
  console.warn(`No run at ${path} in Tiled`);
  return null;
}

/** `requested` row kept within a detector of `rows` rows; null for its middle */
export function clampRow(
  requested: number | null,
  rows: number | undefined,
): number | null {
  if (requested === null || rows === undefined) return null;
  return Math.min(Math.max(requested, 0), rows - 1);
}

/**
 * The live projections of the latest tomography scan: its summary and the
 * sinogram of detector `requestedRow` (null for the middle row), polled while
 * it runs. Darks and flats runs are ignored.
 */
export function useTomographyData(requestedRow: number | null): {
  summary: TomographySummary | null;
  sinogram: Sinogram | null;
  /** The row shown: `requestedRow` within the detector, null for the middle */
  row: number | null;
  status: ScanStatus | null;
  /** Why the run can't be shown (Tiled's 404 or 422 detail); polling stops */
  error: string | null;
} {
  const { instrumentSession } = useInstrumentSession();
  const [run, setRun] = useState<Run | null>(null);
  const [running, setRunning] = useState(false);
  const [status, setStatus] = useState<ScanStatus | null>(null);
  const [summary, setSummary] = useState<TomographySummary | null>(null);
  const [sinogram, setSinogram] = useState<Sinogram | null>(null);
  const [error, setError] = useState<string | null>(null);

  // A row past the detector (another tab, an earlier scan) is clamped; until
  // the frame shape is known, Tiled's default, the middle
  const row = clampRow(requestedRow, summary?.frame_shape?.[0]);

  /** The run shown, for the scan events' listener */
  const runRef = useRef<Run | null>(null);

  // Follow the scan events. Subscribed directly, not through useScanEvents,
  // so that none of the three runs' events can be batched away.
  useEffect(() => {
    let stopped = false;
    /** How each run not (yet) shown ended, if it has */
    const ended = new Map<string, "finished" | "failed">();
    /** Order of the running events, so a slow start document can't win */
    let started = 0;
    let shown = 0;

    const unsubscribe = scanEventSource.subscribe(event => {
      if (event.status !== "running") {
        if (event.uuid === runRef.current?.uuid) {
          setRunning(false); // triggers the final poll
          if (event.status === "failed") setStatus("failed");
        } else {
          ended.set(event.uuid, event.status);
        }
        return;
      }
      const path = runPath(instrumentSession, event.uuid);
      if (!path) {
        console.warn("Invalid instrument session; can't find the run in Tiled");
        return;
      }
      const order = ++started;
      void imageTypeOf(path, () => stopped).then(imageType => {
        if (stopped || imageType !== "projection" || order < shown) return;
        shown = order;
        const end = ended.get(event.uuid);
        ended.clear();
        runRef.current = { uuid: event.uuid, path };
        setRun(runRef.current);
        setRunning(end === undefined);
        setStatus(end === "failed" ? "failed" : "scanning");
        setSummary(null);
        setSinogram(null);
        setError(null);
      });
    });

    return () => {
      stopped = true;
      unsubscribe();
    };
  }, [instrumentSession]);

  // Poll during the scan, at once when the row changes, and once more after
  useEffect(() => {
    if (!run) return;
    if (error) {
      // retrying won't help; the scan itself still ends
      if (!running) setStatus(s => (s === "failed" ? s : "complete"));
      return;
    }
    const rowQuery = row === null ? "" : `row=${row}&`;
    const summaryUrl = `/api/data/tomography/summary/${run.path}`;
    const sinogramUrl = `/api/data/tomography/sinogram/${run.path}?${rowQuery}size=${SINOGRAM_SIZE}`;

    async function poll(cancelled: () => boolean): Promise<PollResult> {
      let answers: [TomographySummary | NotReady, Sinogram | NotReady];
      try {
        answers = await Promise.all([
          fetchJson<TomographySummary>(summaryUrl),
          fetchJson<Sinogram>(sinogramUrl),
        ]);
      } catch (err) {
        if (cancelled()) return "done"; // the run or row changed meanwhile
        if (
          err instanceof HttpError &&
          (err.status === 404 || err.status === 422)
        ) {
          setError(err.detail); // stops polling
          return "done";
        }
        console.error("Polling error:", err);
        return "error";
      }
      if (cancelled()) return "done";
      const [newSummary, newSinogram] = answers;
      if (!("notReady" in newSummary)) setSummary(newSummary);
      if (!("notReady" in newSinogram)) setSinogram(newSinogram);
      // the next poll tries again; after the scan, wait for its stop document
      if ("notReady" in newSinogram) return newSinogram;
      if ("notReady" in newSummary) return newSummary;
      if (!running && !newSummary.finished) return { retryAfterMs: 1000 };
      return "done";
    }

    return pollScan(poll, { running, setStatus, immediate: true });
  }, [run, running, row, error]);

  return { summary, sinogram, row, status, error };
}
