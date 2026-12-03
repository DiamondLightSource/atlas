import { Box, Chip, Stack } from "@mui/material";

type PuckStateColor = "default" | "info" | "success";

type PuckProps = {
  label: string;
  row: string;
  column: string;
  color?: PuckStateColor;
  isDisabled?: boolean;
};

export function PuckBase(props: PuckProps) {
  return (
    <Box sx={{ gridColumn: props.column, gridRow: props.row }}>
      <Stack direction="row" spacing={2}>
        <Chip
          label={props.label}
          disabled={props.isDisabled}
          color={props.color ? props.color : "default"}
          sx={{ width: 50, height: 50, borderRadius: "50%" }}
        />
      </Stack>
    </Box>
  );
}
