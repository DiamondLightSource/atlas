import { Box, Typography } from "@mui/material";
import { ImagePlot } from "@diamondlightsource/davidia";
import { ReactGridLayout, useContainerWidth } from "react-grid-layout";
import { useLayoutEffect, useMemo, useState, type ComponentProps } from "react";
import {
  useSpectroscopyData,
  type DataChannels,
  type PlotKind,
} from "./useSpectroscopyData";
import { useStripesBehind } from "../../hooks/useStripesBehind";
import { beamWarning } from "./plotKinds";
import { DataSource } from "./dataSource";
import ScanStatusLine from "../ScanStatusLine";
import CamPva from "../CamPva";
import type { Cell } from "../cell";

const OVERVIEW_SRC =
  "https://visr-pvws.diamond.ac.uk/mjpg/BL01C-DI-DCAM-04:PVA:OUTPUT";

const CHANNELS = [
  { key: "red", label: "Red channel" },
  { key: "green", label: "Green channel" },
  { key: "blue", label: "Blue channel" },
] as const;

type ChannelKey = (typeof CHANNELS)[number]["key"];
type PlotValues = ComponentProps<typeof ImagePlot>["values"];
type ImageKey = ChannelKey | "composite";
export type SpectroscopyData = Partial<Record<ImageKey, PlotValues>>;

// ---------------------------------------------------------------------------
// Data source -> channel mapping
// ---------------------------------------------------------------------------

const SOURCE_CHANNELS: Record<
  DataSource,
  Record<
    ImageKey,
    `${"camera" | "diodes"}${"Red" | "Green" | "Blue" | "Composite"}`
  >
> = {
  [DataSource.Camera]: {
    red: "cameraRed",
    green: "cameraGreen",
    blue: "cameraBlue",
    composite: "cameraComposite",
  },
  [DataSource.Diodes]: {
    red: "diodesRed",
    green: "diodesGreen",
    blue: "diodesBlue",
    composite: "diodesComposite",
  },
};

function selectChannels(
  data: DataChannels | null | undefined,
  dataSource: DataSource,
): SpectroscopyData {
  if (!data) return {};
  const mapping = SOURCE_CHANNELS[dataSource];
  return {
    red: data[mapping.red],
    green: data[mapping.green],
    blue: data[mapping.blue],
    composite: data[mapping.composite],
  };
}

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------

interface SpectroscopyPlotsProps {
  dataSource: DataSource;
  plotKind: PlotKind;
  expanded: boolean;
  plotAspectRatio: number | "auto" | "equal";
}

function SpectroscopyPlots({
  dataSource,
  plotKind,
  expanded,
  plotAspectRatio,
}: SpectroscopyPlotsProps) {
  const { width, containerRef, mounted } = useContainerWidth();
  const stripes = useStripesBehind(
    containerRef as React.RefObject<HTMLElement | null>,
  );
  const { data, status } = useSpectroscopyData(plotKind, stripes);
  const channels = useMemo(
    () => selectChannels(data, dataSource),
    [data, dataSource],
  );

  // -------------------------------------------------------------------------
  // Grid sizing
  // -------------------------------------------------------------------------

  const totalRows = 10;
  const rowsPerPlot = expanded ? totalRows / 2 : totalRows;
  const cols = expanded ? 2 : 5;
  const minimumRowHeight = 20;
  const minimumGridHeight = minimumRowHeight * totalRows;
  const [containerHeight, setContainerHeight] = useState(0);

  useLayoutEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const resizeObserver = new ResizeObserver(([entry]) => {
      setContainerHeight(entry.contentRect.height);
    });
    resizeObserver.observe(container);

    return () => resizeObserver.disconnect();
  }, [containerRef]);

  const rowHeight =
    containerHeight > 0
      ? Math.max(containerHeight / totalRows, minimumRowHeight)
      : expanded
        ? minimumRowHeight
        : 50;
  const gridHeight = rowHeight * totalRows;

  // -------------------------------------------------------------------------
  // Cells
  // -------------------------------------------------------------------------
  const overviewCell: Cell = {
    key: "overview",
    title: "Overview",
    content: <CamPva src={OVERVIEW_SRC} alt="DCAM-01" />,
  };

  const plot = (values: PlotValues | undefined) =>
    values ? (
      <ImagePlot
        aspect={plotAspectRatio}
        plotConfig={{ xValues: data.xValues, yValues: data.yValues }}
        customToolbarChildren={null}
        values={values}
        tightAxes
      />
    ) : null;

  const channelCells: Cell[] = CHANNELS.map(({ key, label }) => ({
    key,
    title: label,
    content: plot(channels[key]),
  }));

  // Not computed yet: empty cells on the same axes as the channels
  const compositeCell: Cell = {
    key: "composite",
    title: "Composite image",
    content: plot(channels.composite),
  };

  // Drawer open: camera + 3 channels + composite in one row (5x1)
  // Drawer closed: 3 channels + composite in a 2x2
  const cells = expanded
    ? [...channelCells, compositeCell]
    : [overviewCell, ...channelCells, compositeCell];

  // -------------------------------------------------------------------------
  // Layout
  // -------------------------------------------------------------------------
  const layout = cells.map(({ key }, i) => ({
    i: key,
    x: i % cols,
    y: Math.floor(i / cols) * rowsPerPlot,
    w: 1,
    h: rowsPerPlot,
    static: true,
  }));

  // -------------------------------------------------------------------------
  // Plot cells
  // -------------------------------------------------------------------------
  const plots = cells.map(({ key, title, content }) => (
    <Box
      key={key}
      sx={{
        width: "100%",
        minHeight: 0,
        display: "flex",
        flexDirection: "column",
        overflow: "hidden",
        borderRight: 1,
        borderColor: "divider",
      }}
    >
      <Typography
        variant="overline"
        color="primary"
        borderBottom={1}
        borderColor={"divider"}
        marginLeft={2}
        flexShrink={0}
      >
        {title}
      </Typography>
      <Box
        sx={{
          flex: 1,
          minHeight: 0,
          overflow: "hidden",
          // davidia wraps every plot in a hardcoded
          // <div style="display:grid;position:relative"> with no height,
          // which breaks the size chain. This gives it one.
          "& > div": { height: "100%" },
        }}
      >
        {content}
      </Box>
    </Box>
  ));

  // -------------------------------------------------------------------------
  // Render
  // -------------------------------------------------------------------------
  return (
    <Box
      sx={{
        flex: "1 1 0",
        display: "flex",
        flexDirection: "column",
        width: "100%",
        minWidth: 0,
        minHeight: 0,
      }}
    >
      <Box
        ref={containerRef! as React.RefObject<HTMLDivElement>}
        sx={{
          flex: "1 1 0",
          width: "100%",
          minWidth: 0,
          height: gridHeight,
          minHeight: minimumGridHeight,
          overflow: "visible",
        }}
      >
        {mounted && (
          <ReactGridLayout
            layout={layout}
            width={width}
            style={{ height: gridHeight }}
            gridConfig={{
              cols: cols,
              rowHeight: rowHeight,
              margin: [0, 0],
            }}
            autoSize
            onLayoutChange={() => {}}
          >
            {plots}
          </ReactGridLayout>
        )}
      </Box>
      <ScanStatusLine status={status} note={beamWarning(plotKind, data.beam)} />
    </Box>
  );
}

export default SpectroscopyPlots;
