import { type Visit, regexToVisit } from "@diamondlightsource/sci-react-ui";

const visitRegex = /^([a-z]{2})([1-9]\d*)-([1-9]\d*)/;
export const visitWithTemplateRegex = new RegExp(`${visitRegex.source}-(.+)$`);

export function visitTextToVisit(visitid?: string): Visit | null {
  if (visitid) {
    const parsedVisit = visitRegex.exec(visitid);
    if (parsedVisit != null) {
      return regexToVisit(parsedVisit);
    }
  }
  return null;
}

/**
 * The proposal and session of an instrument session, as Tiled's catalog nests
 * them: "cm12345-1" gives proposal "cm12345" and session "cm12345-1"
 */
export function proposalAndSession(
  instrumentSession?: string | null,
): { proposal: string; session: string } | null {
  const parsed = instrumentSession ? visitRegex.exec(instrumentSession) : null;
  if (!parsed) return null;
  return { proposal: parsed[1] + parsed[2], session: parsed[0] };
}
