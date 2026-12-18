import { useState } from "react";
import { Box } from "@mui/material";
import {
  BatonContextProvider,
  ConnectedPlot,
} from "@diamondlightsource/davidia";
import "@diamondlightsource/davidia/index.css";
import { exploreConfig, explorePlotIds } from "./exploreConfig";

/** Lets plots shrink to fit their grid cell */
const plotCellSx = {
  minWidth: 0,
  minHeight: 0,
};

/** davidia server */
function davidiaUrl() {
  const protocol = window.location.protocol === "https:" ? "wss:" : "ws:";
  return `${protocol}//${window.location.host}/api/davidia`;
}

export function ARPESExplorePage() {
  const [uuid] = useState(() => crypto.randomUUID().slice(-8));
  const [{ ids, config }] = useState(() => {
    const ids = explorePlotIds(`explore-${uuid}-`);
    return { ids, config: exploreConfig(ids) };
  });
  const connection = { uuid, baseUrl: davidiaUrl() };
  const profile = { canEditSelections: false, customToolbarChildren: null };

  return (
    <BatonContextProvider>
      <Box
        sx={{
          flex: 1,
          minHeight: 0,
          display: "grid",
          gridTemplateColumns: "1fr 1fr 0.8fr",
          gap: 1,
        }}
      >
        <Box sx={plotCellSx}>
          <ConnectedPlot
            {...connection}
            plotId={ids.energyMap}
            source={config.energyMap.source}
            events={config.energyMap.events}
            initialSelections={config.energyMap.initialSelections}
            selectionOptions={config.energyMap.selectionOptions}
          />
        </Box>

        <Box sx={plotCellSx}>
          <ConnectedPlot
            {...connection}
            plotId={ids.detectorImage}
            depends_on={ids.energyMap}
            events={config.detectorImage.events}
            initialSelections={config.detectorImage.initialSelections}
            selectionOptions={config.detectorImage.selectionOptions}
          />
        </Box>

        <Box
          sx={{
            minWidth: 0,
            minHeight: 0,
            display: "grid",
            gridTemplateRows: "1fr 1fr 120px",
            gap: 1,
          }}
        >
          <Box sx={plotCellSx}>
            <ConnectedPlot
              {...connection}
              {...profile}
              plotId={ids.edc}
              depends_on={ids.detectorImage}
            />
          </Box>
          <Box sx={plotCellSx}>
            <ConnectedPlot
              {...connection}
              {...profile}
              plotId={ids.mdc}
              depends_on={ids.detectorImage}
            />
          </Box>
          <Box sx={{ ...plotCellSx, border: 1, borderColor: "divider" }}>
            <ConnectedPlot
              {...connection}
              {...profile}
              plotId={ids.intersection}
              depends_on={ids.detectorImage}
            />
          </Box>
        </Box>
      </Box>
    </BatonContextProvider>
  );
}
