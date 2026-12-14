import { useLatestRun, useRunEventsConnectionStatus } from "@atlas/run-events";
import { Typography } from "@mui/material";

export function Subscribe() {
  const run = useLatestRun();
  const subscriptionStatus = useRunEventsConnectionStatus();
  const summary = run ? `${run.id} is ${run.state}` : "";
  console.log(run?.metadata);

  return (
    <>
      <Typography>{summary}</Typography>
      <Typography variant="caption">{subscriptionStatus}</Typography>
    </>
  );
}
