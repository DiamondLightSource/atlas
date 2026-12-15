import type { NDT } from "@diamondlightsource/davidia";
import { useEffect, useMemo, useState } from "react";
import { useScanEvents } from "../../hooks/scanEvents/useScanEvents";
import { fetchJson, type NotReady } from "../../utils/fetchJson";
import { pollScan, type PollResult } from "../../utils/pollScan";
import type { ScanStatus } from "../scanStatus";
import {
  binEdgesToAxis,
  DEFAULT_STRIPES,
  EMPTY_AXIS,
  emptyNdt,
  orEmptyLike,
  pixelEdges,
  splitEdges,
  cellPixelsFor,
  toRgbNdt,
  type RGBColour,
  type StripeColours,
} from "../../utils/rgbImage";

/** SpectroscopyData wrapped as NDT for ease of Davidia plotting */
export interface DataChannels {
  cameraRed: NDT;
  cameraGreen: NDT;
  cameraBlue: NDT;
  diodesRed: NDT;
  diodesGreen: NDT;
  diodesBlue: NDT;
  /** Composite images; not computed yet, so all empty cells for now */
  cameraComposite: NDT;
  diodesComposite: NDT;
  xValues: NDT;
  yValues: NDT;
  /** The beam size /render drew with, and where it came from (Gaussian and footprints) */
  beam?: Beam;
}

/** A beam size (FWHM, in motor units) and where /render took it from */
export type Beam = {
  x: number;
  y: number;
  source: "request" | "metadata" | "scan step";
};

/** Return type of `/api/data/binned` */
type SpectroscopyData = {
  RedTotal: (number | null)[][];
  GreenTotal: (number | null)[][];
  BlueTotal: (number | null)[][];
  /** Null for a run without diodes */
  DiodesRed: (number | null)[][] | null;
  DiodesGreen: (number | null)[][] | null;
  DiodesBlue: (number | null)[][] | null;
  /** X bin edges with size of the above datasets + 1 */
  x_limits: number[];
  /** Y bin edges with size of the above datasets + 1 */
  y_limits: number[];
};

type Matrix = (number | null)[][];

/** Return type of `/api/data/render` (JSON) */
type RenderData = {
  viewport: {
    x0: number;
    x1: number;
    y0: number;
    y1: number;
    width: number;
    height: number;
  };
  channels: Record<"RedTotal" | "GreenTotal" | "BlueTotal", Matrix> &
    /** Null for a run without diodes */
    Record<"DiodesRed" | "DiodesGreen" | "DiodesBlue", Matrix | null>;
  coverage: number[][];
  outline?: number[][];
  beam?: Beam;
};

/** How the scan is drawn: /binned's cells, or one of /render's kinds */
export type PlotKind = "cells" | "rectangles" | "gaussian" | "ovals";

/**
 * Whether footprints are drawn with /render's white outlines; without them
 * the footprints meet edge to edge
 */
export const DRAW_OUTLINES = false;

/** Longest side, in pixels, of the images /render draws */
export const RENDER_SIZE = 200;

/** The binned images of a run, or NotReady */
export function fetchData(uuid: string): Promise<SpectroscopyData | NotReady> {
  return fetchJson<SpectroscopyData>(`/api/data/binned/${uuid}`);
}

/** A run drawn by /render over the scan's extent, or NotReady */
export function fetchRender(
  uuid: string,
  kind: Exclude<PlotKind, "cells">,
): Promise<RenderData | NotReady> {
  return fetchJson<RenderData>(
    `/api/data/render/${uuid}?kind=${kind}&size=${RENDER_SIZE}`,
  );
}

/**
 * /binned's or /render's answer as plot images, empty cells in the given
 * stripes. A channel the run lacks (the diodes) is drawn all empty.
 */
export function toChannels(
  answer: SpectroscopyData | RenderData | null,
  stripes: StripeColours,
): DataChannels {
  if (answer && "viewport" in answer) {
    const v = answer.viewport;
    const ch = answer.channels;
    const options = {
      cellPixels: 1,
      coverage: answer.coverage,
      outline: DRAW_OUTLINES ? answer.outline : undefined,
    };
    const image = (matrix: Matrix | null, colour: RGBColour) =>
      toRgbNdt(orEmptyLike(matrix, ch.RedTotal), colour, stripes, options);
    return {
      cameraRed: image(ch.RedTotal, "red"),
      cameraGreen: image(ch.GreenTotal, "green"),
      cameraBlue: image(ch.BlueTotal, "blue"),
      diodesRed: image(ch.DiodesRed, "red"),
      diodesGreen: image(ch.DiodesGreen, "green"),
      diodesBlue: image(ch.DiodesBlue, "blue"),
      cameraComposite: image(null, "gray"),
      diodesComposite: image(null, "gray"),
      xValues: binEdgesToAxis(pixelEdges(v.x0, v.x1, v.width)),
      yValues: binEdgesToAxis(pixelEdges(v.y0, v.y1, v.height)),
      beam: answer.beam,
    };
  }
  const binned = answer;
  if (!binned) {
    const empty = emptyNdt(stripes);
    return {
      cameraRed: empty,
      cameraGreen: empty,
      cameraBlue: empty,
      diodesRed: empty,
      diodesGreen: empty,
      diodesBlue: empty,
      cameraComposite: empty,
      diodesComposite: empty,
      xValues: EMPTY_AXIS,
      yValues: EMPTY_AXIS,
    };
  }
  // every channel and both axes split each cell into the same number of pixels
  const parts = cellPixelsFor(
    binned.RedTotal[0]?.length ?? 1,
    binned.RedTotal.length,
  );
  const image = (matrix: (number | null)[][] | null, colour: RGBColour) =>
    toRgbNdt(orEmptyLike(matrix, binned.RedTotal), colour, stripes, {
      cellPixels: parts,
    });
  return {
    cameraRed: image(binned.RedTotal, "red"),
    cameraGreen: image(binned.GreenTotal, "green"),
    cameraBlue: image(binned.BlueTotal, "blue"),
    diodesRed: image(binned.DiodesRed, "red"),
    diodesGreen: image(binned.DiodesGreen, "green"),
    diodesBlue: image(binned.DiodesBlue, "blue"),
    cameraComposite: image(null, "gray"),
    diodesComposite: image(null, "gray"),
    xValues: binEdgesToAxis(splitEdges(binned.x_limits, parts)),
    yValues: binEdgesToAxis(splitEdges(binned.y_limits, parts)),
  };
}

/**
 * The scan drawn as `kind`, polled while it runs, with empty cells in
 * `stripes`
 */
export function useSpectroscopyData(
  kind: PlotKind = "cells",
  stripes: StripeColours = DEFAULT_STRIPES,
): {
  data: DataChannels;
  running: boolean;
  status: ScanStatus | null;
} {
  const scanEvent = useScanEvents();
  const [running, setRunning] = useState<boolean>(false);
  const [status, setStatus] = useState<ScanStatus | null>(null);
  const [uuid, setUuid] = useState<string | null>(null);
  // kept as the server answered, so a theme change redraws it without a poll
  const [answer, setAnswer] = useState<SpectroscopyData | RenderData | null>(
    null,
  );
  const data = useMemo(() => toChannels(answer, stripes), [answer, stripes]);

  // React to scan updates
  useEffect(() => {
    if (!scanEvent) return;

    if (scanEvent.status === "running") {
      setRunning(true);
      setUuid(scanEvent.uuid);
      setStatus("scanning");
    } else if (
      scanEvent.status === "finished" ||
      scanEvent.status === "failed"
    ) {
      setRunning(false); // triggers final poll below
      if (scanEvent.status === "failed") setStatus("failed");
    }
  }, [scanEvent]);

  // Poll during scan + once more afterwards
  useEffect(() => {
    if (!uuid) return;
    const run = uuid;

    async function poll(cancelled: () => boolean): Promise<PollResult> {
      try {
        const resp = await (kind === "cells"
          ? fetchData(run)
          : fetchRender(run, kind));
        if (cancelled()) return "done"; // the kind or scan changed meanwhile
        if ("notReady" in resp) return resp; // the next poll tries again
        setAnswer(resp);
      } catch (err) {
        console.error("Polling error:", err);
        return "error";
      }
      return "done";
    }

    return pollScan(poll, { running, setStatus });
  }, [running, uuid, kind]);

  return { data, running, status };
}
