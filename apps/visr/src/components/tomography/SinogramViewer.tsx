import { Box, Typography } from "@mui/material";
import { HeatmapPlot, type NDT } from "@diamondlightsource/davidia";
import ndarray from "ndarray";
import { useMemo } from "react";
import type { Sinogram } from "./useTomographyData";

/** Percentiles the colour scale spans, as Tiled's PNGs do */
const LOW_PERCENTILE = 0.5;
const HIGH_PERCENTILE = 99.5;

interface Props {
  sinogram: Sinogram | null;
  /** Why the scan can't be shown, in place of the plot */
  error?: string | null;
}

/** `count + 1` evenly spaced edges from `start`, `step` apart */
function evenEdges(start: number, step: number, count: number): number[] {
  return Array.from({ length: count + 1 }, (_, i) => start + i * step);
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

function toAxis(edges: number[]): NDT {
  return ndarray(Float64Array.from(edges), [edges.length]) as NDT;
}

/** The value at `percentile` of sorted `values` */
function percentile(sorted: Float32Array, percentile: number): number {
  const i = Math.round(((sorted.length - 1) * percentile) / 100);
  return sorted[i];
}

/** The sinogram as plot values and axes, missing values as NaN */
function toPlot(sinogram: Sinogram) {
  const rows = sinogram.sinogram.length;
  const columns = sinogram.sinogram[0]?.length ?? 0;
  const values = new Float32Array(rows * columns);
  sinogram.sinogram.forEach((row, r) =>
    row.forEach((v, c) => (values[r * columns + c] = v ?? NaN)),
  );

  const finite = values.filter(Number.isFinite).sort();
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
    : evenEdges(0, sinogram.row_binning, rows);

  return {
    values: ndarray(values, [rows, columns]) as NDT,
    domain,
    xValues: toAxis(evenEdges(0, sinogram.binning, columns)),
    yValues: toAxis(yEdges),
    yLabel: byAngle ? "Angle (°)" : "Projection",
  };
}

/** The live sinogram of one detector row: one row per projection so far */
export default function SinogramViewer({ sinogram, error }: Props) {
  const plot = useMemo(
    () => (sinogram?.sinogram.length ? toPlot(sinogram) : null),
    [sinogram],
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

  // nothing yet, or Tiled is still writing the first projections
  if (!plot) return <Box />;

  return (
    <HeatmapPlot
      aspect="auto"
      plotConfig={{
        xValues: plot.xValues,
        yValues: plot.yValues,
        xLabel: "Detector column",
        yLabel: plot.yLabel,
      }}
      values={plot.values}
      domain={plot.domain}
      customToolbarChildren={null}
    />
  );
}
