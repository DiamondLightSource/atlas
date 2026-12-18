import { Box, Stack, Typography } from "@mui/material";
import { PucksTable } from "../components/PucksTable/PucksTable";
import { PuckPositions } from "../components/PucksTable/PuckPositions";

function Pucks() {
  return (
    <Box sx={{ display: "flex", justifyContent: "center", mt: 3 }}>
      <Stack direction="column" alignItems="center" spacing={3}>
        <Typography variant="h4" component="h1" textAlign="center">
          Pucks for instrument i15-1
        </Typography>
        <Stack direction={"row"} spacing={4}>
          <PuckPositions />
          <PucksTable />
        </Stack>
      </Stack>
    </Box>
  );
}

export default Pucks;
