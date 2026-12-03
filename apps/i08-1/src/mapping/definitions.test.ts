import { RectangularSelection } from "@diamondlightsource/davidia";
import {
  regionFromSelection,
  toPandaScanParameters,
  toSelection,
  type MappingDefinition,
} from "./definitions";

const definition: MappingDefinition = {
  id: "roi-id",
  name: "ROI 0",
  colour: "#7c5ee0",
  scan: {
    region: {
      fastStart: 0.001,
      fastStop: 0.004,
      slowStart: -0.002,
      slowStop: 0.003,
    },
    path: { xPoints: 20, yPoints: 30 },
    exposure: 0.5,
  },
};

describe("toSelection", () => {
  it("creates a rectangle covering the region", () => {
    const selection = toSelection(definition, true);
    expect(selection.start[0]).toBeCloseTo(0.001);
    expect(selection.start[1]).toBeCloseTo(-0.002);
    expect(selection.lengths[0]).toBeCloseTo(0.003);
    expect(selection.lengths[1]).toBeCloseTo(0.005);
  });

  it("shares the definition's id, name and colour", () => {
    const selection = toSelection(definition, true);
    expect(selection.id).toBe("roi-id");
    expect(selection.name).toBe("ROI 0");
    expect(selection.colour).toBe("#7c5ee0");
  });

  it("is dashed only when not selected", () => {
    expect(toSelection(definition, true).asDashed).toBe(false);
    expect(toSelection(definition, false).asDashed).toBe(true);
  });

  it("round trips through regionFromSelection", () => {
    const region = regionFromSelection(toSelection(definition, true));
    expect(region.fastStart).toBeCloseTo(0.001);
    expect(region.fastStop).toBeCloseTo(0.004);
    expect(region.slowStart).toBeCloseTo(-0.002);
    expect(region.slowStop).toBeCloseTo(0.003);
  });
});

describe("regionFromSelection", () => {
  it("uses the start and lengths of a rectangle", () => {
    const selection = new RectangularSelection([1, 2], [3, 4]);
    expect(regionFromSelection(selection)).toEqual({
      fastStart: 1,
      fastStop: 4,
      slowStart: 2,
      slowStop: 6,
    });
  });

  it("orders start before stop for rectangles drawn backwards", () => {
    const selection = new RectangularSelection([4, 6], [-3, -4]);
    expect(regionFromSelection(selection)).toEqual({
      fastStart: 1,
      fastStop: 4,
      slowStart: 2,
      slowStop: 6,
    });
  });
});

describe("toPandaScanParameters", () => {
  it("maps a scan onto panda_scan params", () => {
    expect(toPandaScanParameters(definition.scan)).toEqual({
      start: 0.001,
      stop: 0.004,
      start_slow: -0.002,
      stop_slow: 0.003,
      num_fast: 20,
      num_slow: 30,
      exposure: 0.5,
    });
  });
});
