import { Box, Typography } from "@mui/material";
import { ImagePlot } from "@diamondlightsource/davidia";
import { useMemo } from "react";
import {
  binEdgesToAxis,
  DEFAULT_STRIPES,
  EMPTY_AXIS,
  emptyNdt,
  pixelEdges,
  toRgbNdt,
  type StripeColours,
} from "../../utils/rgbImage";
import type { Sinogram } from "./useTomographyData";

/** Percentiles the grey scale spans, black to white, as Tiled's PNGs do */
const LOW_PERCENTILE = 0.5;
const HIGH_PERCENTILE = 99.5;

interface Props {
  sinogram: Sinogram | null;
  /** Why the scan can't be shown, in place of the plot */
  error?: string | null;
  /** Drawn where there is no value, and in place of the plot before any data */
  stripes?: StripeColours;
}

/**
 * Edges around `centres`, halfway between neighbours, so a single row still
 * has a height (`fallbackStep`)
 */
function edgesAround(centres: number[], fallbackStep: number): number[] {
  if (centres.length < 2) {
    return [centres[0] - fallbackStep / 2, centres[0] + fallbackStep / 2];
  }
  const middles = centres
    .slice(1)
    .map((centre, i) => (centres[i] + centre) / 2);
  return [
    2 * centres[0] - middles[0],
    ...middles,
    2 * centres[centres.length - 1] - middles[middles.length - 1],
  ];
}

/** The value at `percentile` of sorted `values` */
function percentile(sorted: Float32Array, percentile: number): number {
  const i = Math.round(((sorted.length - 1) * percentile) / 100);
  return sorted[i];
}

/** The sinogram as a greyscale image and its axes, missing values as stripes */
function toPlot(sinogram: Sinogram, stripes: StripeColours) {
  const rows = sinogram.sinogram.length;
  const columns = sinogram.sinogram[0]?.length ?? 0;

  const finite = Float32Array.from(
    sinogram.sinogram.flat().filter(v => v !== null && isFinite(v)),
  ).sort();
  const domain: [number, number] = finite.length
    ? [percentile(finite, LOW_PERCENTILE), percentile(finite, HIGH_PERCENTILE)]
    : [0, 1];
  if (domain[1] <= domain[0]) domain[1] = domain[0] + 1;

  // rows at their angles if every one has one, else by projection
  const angles = sinogram.angles;
  const byAngle =
    angles.length === rows && angles.every(a => a !== null && isFinite(a));
  const yEdges = byAngle
    ? edgesAround(angles as number[], 1)
    : pixelEdges(0, rows * sinogram.row_binning, rows);

  return {
    image: toRgbNdt(sinogram.sinogram, "gray", stripes, {
      cellPixels: 1,
      domain,
    }),
    xValues: binEdgesToAxis(pixelEdges(0, columns * sinogram.binning, columns)),
    yValues: binEdgesToAxis(yEdges),
    yLabel: byAngle ? "Angle (°)" : "Projection",
  };
}

/** The live sinogram of one detector row: one row per projection so far */
export default function SinogramViewer({
  sinogram,
  error,
  stripes = DEFAULT_STRIPES,
}: Props) {
  const plot = useMemo(
    () => (sinogram?.sinogram.length ? toPlot(sinogram, stripes) : null),
    [sinogram, stripes],
  );

  if (error) {
    return (
      <Box
        sx={{
          height: "100%",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          p: 2,
        }}
      >
        <Typography variant="body2" color="error" textAlign="center">
          {error}
        </Typography>
      </Box>
    );
  }

  return (
    <ImagePlot
      aspect="auto"
      plotConfig={{
        // nothing yet, or Tiled is still writing the first projections: empty
        xValues: plot?.xValues ?? EMPTY_AXIS,
        yValues: plot?.yValues ?? EMPTY_AXIS,
        xLabel: "Detector column",
        yLabel: plot?.yLabel ?? "Angle (°)",
      }}
      values={plot?.image ?? emptyNdt(stripes)}
      customToolbarChildren={null}
      tightAxes
    />
  );
}
