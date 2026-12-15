import { Box } from "@mui/material";
import { ImagePlot } from "@diamondlightsource/davidia";
import ndarray from "ndarray";
import createArrayFromView from "../../utils/createArrayFromView";
import { toRgbImage } from "../../utils/rgbImage";

// Not importing Plane in case we move SliceViewer somewhere else as a generic component
enum Plane {
  X,
  Y,
  Z,
}

interface Props {
  volumeData: Uint8Array;
  volumeShape: [number, number, number];
  plane: Plane;
  slice: number;
  threshold?: number; // raw 0–255; values at or below render black
  resizeKey?: string; //if this depends on a value, the plot will remount every time that value changes. If no need for it to remound, leave as undefined
}
export default function SliceViewer({
  volumeData,
  volumeShape,
  plane,
  slice,
  threshold = 0,
  resizeKey,
}: Props) {
  if (volumeData == undefined || volumeShape == undefined) {
    return <Box />;
  }

  const volume = ndarray(volumeData, volumeShape);
  let sliceNdarray: ndarray.NdArray<Uint8Array>;

  switch (plane) {
    case Plane.Z: {
      sliceNdarray = createArrayFromView(volume.pick(slice, null, null));
      break;
    }
    case Plane.Y: {
      sliceNdarray = createArrayFromView(volume.pick(null, slice, null));
      break;
    }
    case Plane.X: {
      sliceNdarray = createArrayFromView(volume.pick(null, null, slice));
      break;
    }
  }

  return (
    <ImagePlot
      key={resizeKey}
      aspect={"equal"}
      plotConfig={{}}
      values={toRgbImage(
        sliceNdarray.data,
        sliceNdarray.shape as [number, number],
        "gray",
        undefined,
        { cellPixels: 1, domain: [threshold, 255] },
      )}
      customToolbarChildren={null}
      tightAxes
    />
  );
}
