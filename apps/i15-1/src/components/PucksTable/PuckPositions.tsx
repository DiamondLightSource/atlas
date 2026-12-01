import PrecisionManufacturingIcon from "@mui/icons-material/PrecisionManufacturing";
import { Box, useTheme } from "@mui/material";
import { PuckBase } from "./PuckBase";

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
      <PuckBase label="1" color="default" isDisabled row="1" column="1" />
      <PuckBase label="2" color="default" row="1" column="2" />
      <PuckBase label="3" color="info" row="1" column="3" />
      <PuckBase label="4" color="info" isDisabled row="2" column="1" />
      <PuckBase label="5" color="success" row="2" column="2" />
      <PuckBase label="6" color="info" row="2" column="3" />
      <PuckBase label="7" color="info" row="3" column="1" />
      <PuckBase label="8" color="success" row="3" column="2" />
      <PuckBase label="9" color="info" row="3" column="3" />
      <PuckBase label="10" color="info" row="3" column="4" />
      <PuckBase label="11" color="info" row="3" column="5" />
      <PuckBase label="12" color="info" row="4" column="1" />
      <PuckBase label="13" color="info" row="4" column="2" />
      <PuckBase label="14" color="info" row="4" column="3" />
      <PuckBase label="15" color="success" row="4" column="4" />
      <PuckBase label="16" color="info" row="4" column="5" />
      <PuckBase label="17" color="info" row="5" column="2" />
      <PuckBase label="18" color="info" row="5" column="3" />
      <PuckBase label="19" color="info" row="5" column="4" />
      <PuckBase label="20" color="info" row="5" column="5" />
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
