import PrecisionManufacturingIcon from "@mui/icons-material/PrecisionManufacturing";
import { Box, useTheme } from "@mui/material";
import { PuckBase, type PuckPositionOnTable } from "./PuckBase";


const positions: PuckPositionOnTable[] = [
  { puckPosition: 1, row: "1", column: "1"},
  { puckPosition: 2, row: "1", column: "2"},
  { puckPosition: 3, row: "1", column: "3"},
  { puckPosition: 4, row: "2", column: "1"},
  { puckPosition: 5, row: "2", column: "2"},
  { puckPosition: 6, row: "2", column: "3"},
  { puckPosition: 7, row: "3", column: "1"},
  { puckPosition: 8, row: "3", column: "2"},
  { puckPosition: 9, row: "3", column: "3"},
  { puckPosition: 10, row: "3", column: "4"},
  { puckPosition: 11, row: "3", column: "5"},
  { puckPosition: 12, row: "4", column: "1"},
  { puckPosition: 13, row: "4", column: "2"},
  { puckPosition: 14, row: "4", column: "3"},
  { puckPosition: 15, row: "4", column: "4"},
  { puckPosition: 16, row: "4", column: "5"},
  { puckPosition: 17, row: "5", column: "2"},
  { puckPosition: 18, row: "5", column: "3"},
  { puckPosition: 19, row: "5", column: "4"},
  { puckPosition: 20, row: "5", column: "5"},
];

export function PuckPositions() {
  const theme = useTheme();
  return (
    <Box
      sx={{
        display: "grid",
        gridTemplateColumns: "repeat(5, 1fr)",
        gridTemplateRows: "repeat(5, 1fr)",
        gap: 2,
        padding: 1,
        backgroundColor: theme.palette.background.paper,
        borderRadius: 2,
      }}
    >
      {positions.map((position) => (
        <PuckBase
          puckPosition={position.puckPosition}
          color="info"
          row={position.row}
          column={position.column}
        />
      ))}
      <Box
        sx={{
          gridColumn: "span 2",
          gridRow: "span 2",
          display: "flex",
          backgroundColor: theme.palette.background.default,
          borderRadius: 2,
        }}
        justifyContent={"center"}
        alignItems={"center"}
      >
        <PrecisionManufacturingIcon sx={{ fontSize: 80 }} />
      </Box>
    </Box>
  );
}
