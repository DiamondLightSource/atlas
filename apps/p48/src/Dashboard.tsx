import { useInstrumentSession } from "@atlas/instrument-session";
import { useAuth } from "@atlas/auth";
import { Box } from "@mui/material";
import { LatestScan } from "./tiled/LatestScan";

export function Dashboard() {
  const { instrumentSession } = useInstrumentSession();
  const { isAuthenticated } = useAuth();

  return (
    <Box
      sx={{ display: "flex", flexDirection: "column", gap: 3, width: "50%" }}
    >
      {isAuthenticated && instrumentSession && (
        <LatestScan session={instrumentSession} />
      )}
    </Box>
  );
}
