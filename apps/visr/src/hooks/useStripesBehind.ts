import { useColorScheme } from "@mui/material";
import { useEffect, useMemo, useState } from "react";
import {
  DEFAULT_STRIPES,
  stripesOn,
  type Rgb,
  type StripeColours,
} from "../utils/rgbImage";

// Empty-cell stripes in the colours of the page behind the plots

/** The first opaque background colour at or above `element`, if any */
function backgroundBehind(element: HTMLElement | null): Rgb | null {
  for (let el = element; el; el = el.parentElement) {
    const parts = getComputedStyle(el).backgroundColor.match(/[\d.]+/g);
    if (parts && parts.length >= 3 && (parts.length < 4 || +parts[3] > 0)) {
      return [+parts[0], +parts[1], +parts[2]];
    }
  }
  return null;
}

/**
 * Stripes matching the background behind `element`, read again when the
 * colour scheme changes (after the browser has applied it)
 */
export function useStripesBehind(
  element: React.RefObject<HTMLElement | null>,
): StripeColours {
  const { mode, systemMode } = useColorScheme();
  const scheme = mode === "system" ? systemMode : mode;
  const [background, setBackground] = useState<string | null>(null);
  useEffect(() => {
    const frame = requestAnimationFrame(() => {
      const found = backgroundBehind(element.current);
      if (found) setBackground(found.join(","));
    });
    return () => cancelAnimationFrame(frame);
  }, [element, scheme]);
  return useMemo(
    () =>
      background
        ? stripesOn(background.split(",").map(Number) as unknown as Rgb)
        : DEFAULT_STRIPES,
    [background],
  );
}
