import {
  Box,
  FormControlLabel,
  Radio,
  RadioGroup,
  Slider,
  Typography,
} from "@mui/material";
import { Plane } from "./plane";

interface Props {
  onSlide: (event: Event, newValue: number | number[]) => void;
  onSetDirection: (event: React.ChangeEvent<HTMLInputElement>) => void;
  onThreshold: (event: Event, newValue: number | number[]) => void;
  onSinogramRow: (event: Event, newValue: number | number[]) => void;
  plane: Plane;
  slice: number;
  threshold: number;
  volumeShape: [number, number, number];
  /** The sinogram's detector row, null for the middle one */
  sinogramRow: number | null;
  /** The detector's rows, from the last scan; null before any scan */
  detectorRows: number | null;
}

export default function Controls({
  onSlide,
  onSetDirection,
  onThreshold,
  onSinogramRow,
  plane,
  slice,
  threshold,
  volumeShape,
  sinogramRow,
  detectorRows,
}: Props) {
  const maxSlice: Record<Plane, number> = {
    [Plane.Z]: volumeShape[0] - 1,
    [Plane.Y]: volumeShape[1] - 1,
    [Plane.X]: volumeShape[2] - 1,
  };

  return (
    <Box
      sx={{
        display: "flex",
        flexDirection: "column",
        gap: 3,
        p: 3,
      }}
    >
      <Box sx={{ display: "flex", flexDirection: "column", gap: 1 }}>
        <Typography variant="body2" color="primary">
          Threshold
        </Typography>
        <Slider
          min={0}
          max={254}
          step={1}
          value={threshold}
          onChange={onThreshold}
          valueLabelDisplay="auto"
          aria-label="Threshold"
        />
      </Box>

      <Typography variant="overline" color="primary">
        Sinogram
      </Typography>

      <Box sx={{ display: "flex", flexDirection: "column", gap: 1 }}>
        <Typography variant="body2" color="primary">
          Row
        </Typography>
        <Slider
          shiftStep={10}
          step={1}
          min={0}
          // before any scan the detector's size is unknown: centred, disabled
          max={detectorRows ? detectorRows - 1 : 1}
          disabled={!detectorRows}
          // in the others' colour while waiting for a scan, not greyed out
          sx={{ "&.Mui-disabled": { color: "primary.main" } }}
          valueLabelDisplay="auto"
          onChange={onSinogramRow}
          value={
            detectorRows ? (sinogramRow ?? Math.floor(detectorRows / 2)) : 0.5
          }
          aria-label="Sinogram row"
        />
      </Box>

      <Typography variant="overline" color="primary">
        Slice View
      </Typography>

      <Box sx={{ display: "flex", flexDirection: "column", gap: 1 }}>
        <Typography variant="body2" color="primary">
          Slice
        </Typography>
        <Slider
          shiftStep={1}
          step={1}
          min={0}
          max={maxSlice[plane]}
          marks
          valueLabelDisplay="auto"
          onChange={onSlide}
          value={slice}
        />
      </Box>

      <Box sx={{ display: "flex", flexDirection: "column", gap: 1 }}>
        <Typography variant="body2" color="primary">
          Axis
        </Typography>
        <RadioGroup row value={plane} onChange={onSetDirection}>
          <FormControlLabel value={Plane.X} control={<Radio />} label="X" />
          <FormControlLabel value={Plane.Y} control={<Radio />} label="Y" />
          <FormControlLabel value={Plane.Z} control={<Radio />} label="Z" />
        </RadioGroup>
      </Box>
    </Box>
  );
}

{
  /* <ToggleButton
    value="revolve"
    selected={revolve}
    size="small"
    onChange={() => onRevolveChange(!revolve)}
    color="secondary"
    sx={{ textTransform: "none" }}
  >
    Revolve
  </ToggleButton> */
}
