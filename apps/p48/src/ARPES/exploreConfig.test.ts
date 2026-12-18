import ndarray from "ndarray";
import {
  centredRange,
  exploreConfig,
  explorePlotIds,
  PLOT_NAMES,
} from "./exploreConfig";

describe("centredRange", () => {
  it("covers the given fraction of the range, centred", () => {
    expect(centredRange([0, 5, 10], 0.2)).toEqual({ start: 4, length: 2 });
  });

  it("ignores values that are not finite", () => {
    expect(centredRange([NaN, 0, Infinity, 10], 0.2)).toEqual({
      start: 4,
      length: 2,
    });
  });

  it("returns null when there are no finite values", () => {
    expect(centredRange([NaN, NaN])).toBeNull();
    expect(centredRange([])).toBeNull();
  });
});

describe("explorePlotIds", () => {
  it("prefixes each plot name", () => {
    const ids = explorePlotIds("explore-abc-");

    for (const [key, name] of Object.entries(PLOT_NAMES)) {
      expect(ids[key as keyof typeof PLOT_NAMES]).toBe(`explore-abc-${name}`);
    }
  });

  it("gives each plot a different id", () => {
    const ids = Object.values(explorePlotIds("p-"));

    expect(new Set(ids).size).toBe(ids.length);
  });
});

describe("exploreConfig", () => {
  const ids = explorePlotIds("p-");
  const config = exploreConfig(ids);
  const xValues = ndarray(new Float64Array([0, 10]));
  const yValues = ndarray(new Float64Array([100, 200]));

  it("starts with a polar-angle selection along x of the energy map", () => {
    expect(
      config.energyMap.initialSelections({ xValues, yValues }),
    ).toMatchObject([
      {
        name: "polar-angle-selection",
        dimension: 0,
        start: [4.85, 0],
        length: 0.3,
      },
    ]);
  });

  it("starts with an energy selection along y and an angle selection along x of the detector image", () => {
    expect(
      config.detectorImage.initialSelections({ xValues, yValues }),
    ).toMatchObject([
      { name: "energy-selection", dimension: 1, start: [0, 148.5], length: 3 },
      { name: "angle-selection", dimension: 0, start: [4.85, 0], length: 0.3 },
    ]);
  });

  it("skips selections for axes without values", () => {
    expect(config.energyMap.initialSelections({})).toEqual([]);
    expect(config.detectorImage.initialSelections({ xValues })).toMatchObject([
      { name: "angle-selection" },
    ]);
  });

  it("drives each integration with the selection along its axis", () => {
    const [toDetectorImage] = config.energyMap.events;
    const [toEnergyMap] = config.detectorImage.events;
    const [polarAngleSelection] = config.energyMap.initialSelections({
      xValues,
      yValues,
    });
    const [energySelection] = config.detectorImage.initialSelections({
      xValues,
      yValues,
    });

    expect(polarAngleSelection).toMatchObject({
      dimension: toDetectorImage.selection_dimension,
    });
    expect(energySelection).toMatchObject({
      dimension: toEnergyMap.selection_dimension,
    });
  });
});
