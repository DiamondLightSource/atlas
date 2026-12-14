import { Box, CircularProgress, Fade, Typography } from "@mui/material";
import { useEffect, useState } from "react";
import {
  SCAN_STATUS_BUSY,
  SCAN_STATUS_TEXT,
  type ScanStatus,
} from "./scanStatus";

// ---------------------------------------------------------------------------
// Scan status: one quiet line under the plots, at the right
// ---------------------------------------------------------------------------

const STATUS_COLOUR: Record<ScanStatus, string> = {
  scanning: "text.secondary",
  loadingLastPoints: "text.secondary",
  complete: "text.secondary",
  lastPointsMissing: "warning.main",
  failed: "error.main",
};

/** "Scan complete" fades out after this long; problems stay */
const COMPLETE_SHOWN_MS = 3000;
const FADE_MS = 1000;

/** One status's text; remounted when the status changes, so a fade starts afresh */
function ScanStatusText({
  status,
  progress,
}: {
  status: ScanStatus;
  progress?: string | null;
}) {
  const [shown, setShown] = useState(true);
  useEffect(() => {
    if (status !== "complete") return;
    const timer = setTimeout(() => setShown(false), COMPLETE_SHOWN_MS);
    return () => clearTimeout(timer);
  }, [status]);
  return (
    <Fade in={shown} timeout={FADE_MS} appear={false}>
      <Box sx={{ display: "flex", alignItems: "center", gap: 0.75 }}>
        {SCAN_STATUS_BUSY.has(status) && (
          <CircularProgress size={10} thickness={5} color="inherit" />
        )}
        <Typography variant="caption" color={STATUS_COLOUR[status]}>
          {SCAN_STATUS_TEXT[status]}
          {progress && ` (${progress})`}
        </Typography>
      </Box>
    </Fade>
  );
}

export default function ScanStatusLine({
  status,
  note,
  progress,
}: {
  status: ScanStatus | null;
  /** A remark about the plots themselves, on the left */
  note?: string | null;
  /** How far the scan has got, after the status, e.g. "120 / 360 projections" */
  progress?: string | null;
}) {
  return (
    <Box
      role="status"
      sx={{
        display: "flex",
        alignItems: "center",
        justifyContent: "flex-end",
        minHeight: 20,
        px: 1,
        flexShrink: 0,
      }}
    >
      {note && (
        <Typography
          variant="caption"
          color="text.secondary"
          sx={{ mr: "auto", pr: 2 }}
        >
          {note}
        </Typography>
      )}
      {status && (
        <ScanStatusText key={status} status={status} progress={progress} />
      )}
    </Box>
  );
}
