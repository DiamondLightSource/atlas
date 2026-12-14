import PrecisionManufacturingIcon from "@mui/icons-material/PrecisionManufacturing";
import { Box, useTheme, type ChipProps } from "@mui/material";
import { PuckBase, type PuckProps } from "./PuckBase";
import { useQuery } from "@apollo/client/react";
import { useLocation } from "react-router-dom";
import { useEffect, useMemo, useState } from "react";
import {
  GET_CONTAINERS,
  INSTRUMENT_KEY,
  PUCK_CONTAINER_TYPE,
  ROBOT_TABLE_NAME,
  type PuckMountStatus,
  type PuckTableData,
} from "./puckUtils";

// Could probably get the positionOptions from the query but this may
// be worse to build...
const positions: PuckProps[] = [
  { puckPosition: 1, row: "1", column: "1" },
  { puckPosition: 2, row: "1", column: "2" },
  { puckPosition: 3, row: "1", column: "3" },
  { puckPosition: 4, row: "2", column: "1" },
  { puckPosition: 5, row: "2", column: "2" },
  { puckPosition: 6, row: "2", column: "3" },
  { puckPosition: 7, row: "3", column: "1" },
  { puckPosition: 8, row: "3", column: "2" },
  { puckPosition: 9, row: "3", column: "3" },
  { puckPosition: 10, row: "3", column: "4" },
  { puckPosition: 11, row: "3", column: "5" },
  { puckPosition: 12, row: "4", column: "1" },
  { puckPosition: 13, row: "4", column: "2" },
  { puckPosition: 14, row: "4", column: "3" },
  { puckPosition: 15, row: "4", column: "4" },
  { puckPosition: 16, row: "4", column: "5" },
  { puckPosition: 17, row: "5", column: "2" },
  { puckPosition: 18, row: "5", column: "3" },
  { puckPosition: 19, row: "5", column: "4" },
  { puckPosition: 20, row: "5", column: "5" },
];

// Basically Omit<PuckTableData, "id" | "session">
// And at some point may want session?
type PuckData = {
  name: string;
  parentPosition: number | null;
  status: PuckMountStatus;
};
// Long story short easier thing will be to get tableData
// one level up and then pass it to both...

export function PuckPositions() {
  const theme = useTheme();
  const location = useLocation();

  const [pucks, setPucks] = useState<PuckProps[]>(positions);

  const { data } = useQuery(GET_CONTAINERS, {
    variables: {
      instrumentKeys: [INSTRUMENT_KEY],
    },
    fetchPolicy: "cache-and-network",
    context: { pathname: location.pathname },
    pollInterval: 1000, // Ok, this needed to poll
  });

  const tableData = useMemo<PuckTableData[]>(() => {
    const edges = data?.containers.edges ?? [];

    return edges
      .filter((edge) => edge.node.type.name === PUCK_CONTAINER_TYPE)
      .map((edge) => ({
        id: String(edge.node.id),
        name: edge.node.name,
        session:
          edge.node.instrumentSessions[0]?.instrumentSessionReference ?? "",
        parentPosition: edge.node.positionInParent?.position ?? null,
        status:
          edge.node.parent?.name === ROBOT_TABLE_NAME ? "Mounted" : "Unmounted",
      }));
  }, [data]);

  useEffect(() => {
    setPucks(() => {
      const updatedPositions: PuckProps[] = positions;
      for (const row of tableData) {
        if (row.status === "Mounted") {
          console.log(row.parentPosition, row.status);
          updatedPositions
            .filter((pos) => pos.puckPosition === row.parentPosition)
            .map((pos) =>
              (pos.isMounted = true)
                ? row.parentPosition !== null
                : (pos.isMounted = false),
            );
        }
        // if (row.parentPosition !== null) {
        //   console.log(row.parentPosition);
        //   updatedPositions
        //     .filter((pos) => pos.puckPosition === row.parentPosition)
        //     //.map((pos) => (pos.isMounted = true));
        //     .map((pos) =>
        //       (pos.isMounted = true)
        //         ? row.parentPosition !== null &&
        //           row.parentPosition === pos.puckPosition
        //         : (pos.isMounted = false),
        //     );
        // }
        // ACHTUNG! Only half works, needs to put isMounted back to false when value changes!!!
        // it's also delayed...
      }
      return updatedPositions;
    });
  }, [tableData]);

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
      {pucks.map((puck) => (
        <PuckBase
          puckPosition={puck.puckPosition}
          row={puck.row}
          column={puck.column}
          color={"success" ? puck.isMounted === true : "info"}
          isMounted={puck.isMounted}
          key={puck.puckPosition}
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
