import { Box, Chip, Stack } from "@mui/material";

type PuckStateColor = "default" | "info" | "success";

export type PuckPositionOnTable = {
  puckPosition: number;
  row: string;
  column: string;
};

// COuld add name later for tooltip
export type PuckProps = PuckPositionOnTable & {
  // color?: PuckStateColor; // this should be depending on state
  isMounted?: boolean;
  isDisabled?: boolean;
};

const COLOR_MAP = {};

export function PuckBase(props: PuckProps) {
  let color: PuckStateColor;
  if (props.isMounted !== undefined && props.isMounted === true) {
    color = "success";
  } else {
    color = "info";
  }
  return (
    <Box sx={{ gridColumn: props.column, gridRow: props.row }}>
      <Stack direction="row" spacing={2}>
        <Chip
          label={props.puckPosition.toString()}
          disabled={props.isDisabled}
          color={color}
          sx={{ width: 50, height: 50, borderRadius: "50%" }}
        />
      </Stack>
    </Box>
  );
}
