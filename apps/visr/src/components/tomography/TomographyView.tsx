import { Box } from "@mui/material";
import { useEffect, useState } from "react";
import TomographyControls from "./TomographyControls";
import { TomographyForm } from "./TomographyForm";
import { Plane } from "./plane";
import ControlsDrawer from "../ControlsDrawer";
import TomographyPlots from "./TomographyPlots";
import { useSharedState } from "../../hooks/useSharedState";
import { useReconstructionVolume } from "./useReconstructionVolume";
import { clampRow, useTomographyData } from "./useTomographyData";

/** Narrowest a plot cell gets before the page scrolls sideways */
const MIN_CELL_WIDTH = 200;

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------

function TomographyView() {
  const volume = useReconstructionVolume();
  // const [revolve, setRevolve] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(true);

  // Shared across all open tabs (and restored on reload)
  const [slice, setSlice] = useSharedState("tomography:slice", 0);
  const [plane, setPlane] = useSharedState<Plane>("tomography:plane", Plane.Z);
  const [threshold, setThreshold] = useSharedState("tomography:threshold", 38); // 38/255 ≈ 0.15, the renderer's old default
  // null for the detector's middle row
  const [sinogramRow, setSinogramRow] = useSharedState<number | null>(
    "tomography:sinogramRow",
    null,
  );

  // The last scan's detector rows, so the row slider keeps its range (and
  // place) from one scan to the next
  const [detectorRows, setDetectorRows] = useSharedState<number | null>(
    "tomography:detectorRows",
    null,
  );
  const row = clampRow(sinogramRow, detectorRows);

  const { summary, sinogram, status, error } = useTomographyData(row);

  const frameRows = summary?.frame_shape?.[0];
  useEffect(() => {
    if (frameRows) setDetectorRows(frameRows);
  }, [frameRows, setDetectorRows]);

  // -------------------------------------------------------------------------
  // Reconstruction workflow: not triggered yet, as the trigger isn't decided.
  // Spectroscopy's is the pattern it may follow: submit once the projections
  // run has finished with usable darks and flats.
  // -------------------------------------------------------------------------
  // const { instrumentSession } = useInstrumentSession();
  // const submitWorkflow = useSubmitWorkflow("visr-reconstruction");
  // const submitted = useRef<string | null>(null); // once per run
  // useEffect(() => {
  //   if (!summary?.finished || summary.calibration_error) return;
  //   if (!summary.calibration?.dark || !summary.calibration.flat) return;
  //   const visit = visitTextToVisit(instrumentSession ?? undefined);
  //   if (!visit || submitted.current === summary.path) return;
  //   submitted.current = summary.path;
  //   submitWorkflow(visit, { "projections-path": summary.path });
  // }, [summary, instrumentSession, submitWorkflow]);

  // -------------------------------------------------------------------------
  // Handlers
  // -------------------------------------------------------------------------
  const handleSlider = (_event: Event, newValue: number | number[]) => {
    setSlice(typeof newValue === "number" ? newValue : newValue[0]);
  };

  const handlePlane = (event: React.ChangeEvent<HTMLInputElement>) => {
    setPlane(Number(event.target.value) as Plane);
  };

  const handleThreshold = (_event: Event, newValue: number | number[]) => {
    setThreshold(typeof newValue === "number" ? newValue : newValue[0]);
  };

  const handleSinogramRow = (_event: Event, newValue: number | number[]) => {
    setSinogramRow(typeof newValue === "number" ? newValue : newValue[0]);
  };

  // revolve to be implemented

  if (!volume) return <Box />;

  // Another tab may switch to an axis with fewer slices, so clamp locally
  const maxSlice: Record<Plane, number> = {
    [Plane.Z]: volume.volumeShape[0] - 1,
    [Plane.Y]: volume.volumeShape[1] - 1,
    [Plane.X]: volume.volumeShape[2] - 1,
  };
  const clampedSlice = Math.min(slice, maxSlice[plane]);

  // -------------------------------------------------------------------------
  // Render
  // -------------------------------------------------------------------------
  return (
    <Box
      sx={{
        display: "flex",
        flexDirection: "column",
        // overview (with the drawer open), detector, sinogram, reconstruction, slice
        minWidth: MIN_CELL_WIDTH * (drawerOpen ? 5 : 4),
        height: "100%",
      }}
    >
      <TomographyPlots
        volumeData={volume.volumeData}
        volumeVisible={true}
        plane={plane}
        slice={clampedSlice}
        threshold={threshold}
        volumeShape={volume.volumeShape}
        drawerOpen={drawerOpen}
        summary={summary}
        sinogram={sinogram}
        sinogramError={error}
        status={status}
      />
      <ControlsDrawer
        open={drawerOpen}
        onToggle={() => setDrawerOpen(prev => !prev)}
        controls={[
          <TomographyForm key="form" />,
          <TomographyControls
            key="controls"
            onSlide={handleSlider}
            onSetDirection={handlePlane}
            onThreshold={handleThreshold}
            onSinogramRow={handleSinogramRow}
            plane={plane}
            slice={clampedSlice}
            threshold={threshold}
            volumeShape={volume.volumeShape}
            sinogramRow={row}
            detectorRows={detectorRows}
          />,
        ]}
      />
    </Box>
  );
}

export default TomographyView;
