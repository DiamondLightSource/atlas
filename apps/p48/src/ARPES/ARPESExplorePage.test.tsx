import { render } from "@atlas/vitest-conf";
import { ConnectedPlot } from "@diamondlightsource/davidia";
import { ARPESExplorePage } from "./ARPESExplorePage";

// stand-in for ConnectedPlot so no websocket is opened
vi.mock("@diamondlightsource/davidia", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@diamondlightsource/davidia")>()),
  ConnectedPlot: vi.fn(() => null),
}));

/** Props of the plots in page order: energy map, detector image, EDC, MDC, intersection */
function renderPlots() {
  render(<ARPESExplorePage />);
  return vi.mocked(ConnectedPlot).mock.calls.map(([props]) => props);
}

describe("ARPESExplorePage", () => {
  afterEach(() => {
    vi.clearAllMocks();
    vi.unstubAllGlobals();
  });

  it("loads the data into the energy map", () => {
    const plots = renderPlots();
    const [energyMap] = plots;

    expect(energyMap.source).toMatchObject({ plugin: "NXSImageSourcePlugin" });
    expect(plots.filter((plot) => plot.source)).toEqual([energyMap]);
  });

  it("sends the results of each plot's selections to the plots on the page", () => {
    const [energyMap, detectorImage, edc, mdc, intersection] = renderPlots();
    const [toDetectorImage] = energyMap.events!;
    const [toEnergyMap, toProfiles, toIntersection] = detectorImage.events!;

    expect(toDetectorImage).toMatchObject({
      source_plot_id: energyMap.plotId,
      output_plot_id: detectorImage.plotId,
    });
    // reads the data from the energy map's source and redraws the energy map
    expect(toEnergyMap).toMatchObject({
      source_plot_id: energyMap.plotId,
      output_plot_id: energyMap.plotId,
    });
    expect(toProfiles).toMatchObject({
      horizontal_plot_id: edc.plotId,
      vertical_plot_id: mdc.plotId,
    });
    expect(toIntersection).toMatchObject({
      output_plot_id: intersection.plotId,
    });
  });

  it("does not let users edit selections on the profiles", () => {
    const [, , edc, mdc, intersection] = renderPlots();

    for (const profile of [edc, mdc, intersection]) {
      expect(profile.canEditSelections).toBe(false);
    }
  });

  it("connects every plot to the same davidia session", () => {
    const plots = renderPlots();

    for (const plot of plots) {
      expect(plot.uuid).toBe(plots[0].uuid);
      expect(plot.baseUrl).toBe(`ws://${window.location.host}/api/davidia`);
    }
  });

  it("uses a secure websocket when served over https", () => {
    vi.stubGlobal("location", { protocol: "https:", host: "example.com" });

    const [plot] = renderPlots();

    expect(plot.baseUrl).toBe("wss://example.com/api/davidia");
  });
});
