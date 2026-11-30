import { Box, Chip, Stack } from "@mui/material";


type PuckStateColor = "default" | "info" | "success"


type PuckProps = {
  label: string,
  color: PuckStateColor,
  row: string,
  column: string,
  isDisabled?: boolean,
}

export function PuckBase(props: PuckProps) {
  return (
    <Box sx={{ gridColumn: props.column, gridRow: props.row}}>
      <Stack direction="row" spacing={2}>
        <Chip
          label={props.label}
          disabled={props.isDisabled}
          color={props.color}
          sx={{ width: 50, height: 50, borderRadius: "50%" }}
        />
      </Stack>
    </Box>
  );
}
