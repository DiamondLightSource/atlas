import { setupWorker } from "msw/browser";
import { handlers } from "./handlers";
import { mockGlazedRunEvents } from "@atlas/run-events/mocks";

/** The mock Glazed the worker serves; drive it from the console with window.glazed */
export const glazed = mockGlazedRunEvents();

declare global {
  interface Window {
    glazed?: typeof glazed;
  }
}
window.glazed = glazed;

export const worker = setupWorker(glazed.handler, ...handlers);
