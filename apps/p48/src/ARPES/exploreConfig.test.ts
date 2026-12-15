import { describe, expect, it } from "vitest";
import { centredRange, explorePlotIds } from "./exploreConfig";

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
  it("prefixes every plot id", () => {
    const ids = explorePlotIds("explore-abc-");
    expect(
      Object.values(ids).every((id) => id.startsWith("explore-abc-")),
    ).toBe(true);
  });
});
