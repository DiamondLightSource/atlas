/* Mock tomography scans for the SSE stream and Tiled's tomography routes */

import type { ScanEventMessage } from "../hooks/scanEvents";

type ImageType = "dark" | "flat" | "projection";

type MockRun = {
  imageType: ImageType;
  /** When the run's first frame lands, ms since the epoch */
  framesFrom: number;
  /** When its stop document lands, once the run has ended */
  stoppedAt?: number;
  /** Projections run only: whether its scan took darks */
  hasDarks?: boolean;
};

const FRAME_SHAPE: [number, number] = [480, 640];
const N_EXPECTED = 90;
const FRAMES_PER_SECOND = 6;
const DEGREES_PER_FRAME = 2;
/** The first projection lands this long after the run starts, so one poll gets a 503 */
const FIRST_FRAME_MS = 400;
/** The stop document reaches the catalog this long after the run's finished event */
const STOP_DELAY_MS = 1000;

const runs = new Map<string, MockRun>();

/** The uid at the end of a catalog path */
export const uidOf = (path: string) => path.split("/").pop() ?? "";

export function mockRun(path: string): MockRun | undefined {
  return runs.get(uidOf(path));
}

/** Frames written so far */
function framesOf(run: MockRun): number {
  const elapsed = Date.now() - run.framesFrom;
  return Math.max(
    0,
    Math.min(N_EXPECTED, Math.floor((elapsed * FRAMES_PER_SECOND) / 1000)),
  );
}

const finished = (run: MockRun) =>
  run.stoppedAt !== undefined && Date.now() >= run.stoppedAt;

/** Why a projections run can't be corrected, as Tiled words it, or null */
export function calibrationError(path: string): string | null {
  const run = mockRun(path);
  return run?.hasDarks === false
    ? `Run '${path}' has no darks_uid: it can't be dark-corrected`
    : null;
}

/** Start document's `image_type`, as Tiled's metadata route returns it */
export function metadataOf(path: string) {
  const run = mockRun(path);
  return {
    data: {
      id: uidOf(path),
      attributes: {
        metadata: {
          start: {
            uid: uidOf(path),
            ...(run && { image_type: run.imageType }),
          },
          stop: run && finished(run) ? { exit_status: "success" } : null,
        },
      },
    },
  };
}

const angleOf = (frame: number) => frame * DEGREES_PER_FRAME;

export function summaryOf(path: string) {
  const run = mockRun(path)!;
  const n = framesOf(run);
  const error = calibrationError(path);
  return {
    path,
    tomography_group: "mock-group",
    darks_uid: run.hasDarks ? "mock-darks" : null,
    flats_uid: "mock-flats",
    image_data_key: "det",
    rotation_angle_key: "theta",
    n_projections: n,
    n_expected: N_EXPECTED,
    angles: Array.from({ length: n }, (_, i) => angleOf(i)),
    angle_source: "readback",
    n_angles_recorded: n,
    frame_shape: n ? FRAME_SHAPE : null,
    finished: finished(run),
    exit_status: finished(run) ? "success" : null,
    exposure: 0.05,
    calibration: error
      ? null
      : {
          dark: { uid: "mock-darks", n_frames: 10, exposure: 0.05 },
          flat: { uid: "mock-flats", n_frames: 10, exposure: 0.05 },
        },
    calibration_error: error,
  };
}

/** Blobs of the mock sample: centre (x, y from the axis, z a detector row), radius, attenuation */
const BLOBS = [
  { x: 0, y: 0, z: 240, r: 120, h: 200, mu: 0.004 },
  { x: 60, y: -30, z: 200, r: 30, h: 60, mu: 0.02 },
  { x: -70, y: 50, z: 300, r: 20, h: 90, mu: 0.03 },
  { x: 20, y: 80, z: 150, r: 15, h: 40, mu: 0.05 },
];

/** Transmission through the sample at detector column `u`, row `row`, angle `degrees` */
function transmission(u: number, row: number, degrees: number): number {
  const theta = (degrees * Math.PI) / 180;
  let path = 0;
  for (const b of BLOBS) {
    if (Math.abs(row - b.z) > b.h) continue;
    const centre =
      FRAME_SHAPE[1] / 2 + b.x * Math.cos(theta) + b.y * Math.sin(theta);
    const d = u - centre;
    if (Math.abs(d) < b.r) path += b.mu * 2 * Math.sqrt(b.r * b.r - d * d);
  }
  return Math.exp(-path);
}

/**
 * The sinogram of detector `row` (null for the middle), binned to at most
 * `size`, or null before the first projection
 */
export function sinogramOf(path: string, row: number | null, size: number) {
  const n = framesOf(mockRun(path)!);
  if (!n) return null;
  const chosen = row ?? Math.floor(FRAME_SHAPE[0] / 2);
  const binning = Math.ceil(FRAME_SHAPE[1] / size);
  const rowBinning = Math.ceil(n / size);
  const columns = Math.floor(FRAME_SHAPE[1] / binning);
  const rows = Math.floor(n / rowBinning);
  const angles = Array.from({ length: rows }, (_, r) =>
    angleOf(r * rowBinning + (rowBinning - 1) / 2),
  );
  return {
    row: chosen,
    angles,
    angle_source: "readback",
    n_angles_recorded: n,
    n_projections: n,
    n_expected: N_EXPECTED,
    binning,
    row_binning: rowBinning,
    sinogram: angles.map(angle =>
      Array.from(
        { length: columns },
        (_, c) =>
          transmission((c + 0.5) * binning, chosen, angle) +
          (Math.random() - 0.5) * 0.02,
      ),
    ),
  };
}

/** How long a mock tomography scan's projections take */
const PROJECTIONS_MS = FIRST_FRAME_MS + (N_EXPECTED * 1000) / FRAMES_PER_SECOND;

/**
 * Sends one tomography scan's events from `startMs` on: its darks (unless
 * `hasDarks` is false), flats and projections runs, each running then
 * finished. Returns when the scan ends, ms from now.
 */
export function sendTomographyScan(
  send: (event: ScanEventMessage) => void,
  startMs: number,
  hasDarks = true,
): number {
  const types: ImageType[] = hasDarks
    ? ["dark", "flat", "projection"]
    : ["flat", "projection"];
  let at = startMs;
  for (const imageType of types) {
    const uuid = crypto.randomUUID();
    const event = {
      uuid,
      filepath: `/mock/path/${imageType}.nxs`,
      snake: false,
    };
    const duration = imageType === "projection" ? PROJECTIONS_MS : 500;
    setTimeout(() => {
      runs.set(uuid, {
        imageType,
        framesFrom: Date.now() + FIRST_FRAME_MS,
        hasDarks: imageType === "projection" ? hasDarks : undefined,
      });
      send({ ...event, status: "running" });
    }, at);
    setTimeout(() => {
      const run = runs.get(uuid);
      if (run) run.stoppedAt = Date.now() + STOP_DELAY_MS;
      send({ ...event, status: "finished" });
    }, at + duration);
    at += duration + 200;
  }
  return at;
}
