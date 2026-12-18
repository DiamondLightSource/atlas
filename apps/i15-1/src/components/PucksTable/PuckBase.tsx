import { Box, Chip } from "@mui/material";

type PuckStateColor = "default" | "info" | "success";

export type PuckPositionOnTable = {
  puckPosition: number;
  row: string;
  column: string;
  isMounted?: boolean;
  isDisabled?: boolean;
};

export function PuckBase(props: PuckPositionOnTable) {
  let color: PuckStateColor;
  if (props.isMounted !== undefined && props.isMounted === true) {
    color = "success";
  } else {
    color = "info";
  }
  return (
    <Box sx={{ gridColumn: props.column, gridRow: props.row }}>
      <Chip
        data-testid="puck-position-chip"
        label={props.puckPosition.toString()}
        disabled={props.isDisabled}
        color={color}
        sx={{ width: 50, height: 50, borderRadius: "50%" }}
      />
    </Box>
  );
}
