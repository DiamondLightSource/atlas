/**
 * Plot linking for the ARPES explore page.
 *
 * The davidia server loads one ARPES cube (polar angle x angle x energy) and the
 * plots are linked by selections:
 *   - the polar-angle selection on the energy map averages the cube over polar angle
 *     into the detector image (angle x energy);
 *   - the energy selection on the detector image averages the cube over energy
 *     into the energy map (polar angle x angle);
 *   - the angle and energy selections on the detector image give the EDC, the MDC
 *     and the sum where they intersect.
 */
import {
  AxialSelection,
  type EventConfig,
  type PlotConfig,
  type SelectionBase,
  type SelectionOptions,
  type SourceConfig,
} from "@diamondlightsource/davidia";

/** Demo data - on p48 the file is mounted into the davidia server from a PVC */
const DEMO_SOURCE: SourceConfig = {
  plugin: "NXSImageSourcePlugin",
  path: "demos/i05-1-62874.nxs",
  dataset: "entry1/analyser/data",
  activate: true,
};

/** Initial selections cover this fraction of the axis range, centred */
const SELECTION_FRACTION = 0.03;
const COLOURS = {
  polarAngle: "#86d03c",
  energy: "#009e73",
  angle: "#2979ff",
};

/**
 * Names of the plots on the page. The davidia server doesn't interpret these, so any
 * unique names work; only the prefix matters to it (see {@link explorePlotIds}).
 */
export const PLOT_NAMES = {
  energyMap: "energy-map",
  detectorImage: "detector-image",
  edc: "edc",
  mdc: "mdc",
  intersection: "intersection",
} as const;

/**
 * Plot ids for one page: {@link PLOT_NAMES} with `prefix` prepended. A davidia server
 * run with `DVD_BATON_FREE_PREFIX=explore-` gives plots whose ids start with "explore-"
 * their own baton, so each browser tab can edit its own selections.
 */
export function explorePlotIds(prefix: string) {
  return Object.fromEntries(
    Object.entries(PLOT_NAMES).map(([key, name]) => [key, prefix + name]),
  ) as Record<keyof typeof PLOT_NAMES, string>;
}

type PlotIds = ReturnType<typeof explorePlotIds>;

export function exploreConfig(ids: PlotIds) {
  return {
    energyMap: {
      source: DEMO_SOURCE,
      events: [
        {
          plugin: "AxisIntegrationPlugin",
          source_plot_id: ids.energyMap,
          output_plot_id: ids.detectorImage,
          integration_axis: 0,
          selection_dimension: 0,
          reduction: "mean",
          transpose: true,
          reverse_output_axis: 0,
          title: "Detector Image",
        },
      ] satisfies EventConfig[],
      initialSelections: (config: PlotConfig): SelectionBase[] =>
        [
          centredSelection(
            config.xValues,
            0,
            "polar-angle-selection",
            COLOURS.polarAngle,
          ),
        ].filter((selection) => selection !== null),
      /** Only the polar-angle selection */
      selectionOptions: { horizontalAxis: 1 } satisfies SelectionOptions,
    },
    detectorImage: {
      events: [
        {
          plugin: "AxisIntegrationPlugin",
          source_plot_id: ids.energyMap,
          output_plot_id: ids.energyMap,
          integration_axis: 2,
          selection_dimension: 1,
          reduction: "mean",
          transpose: true,
          reverse_output_axis: 0,
          title: "Constant Energy Map",
        },
        {
          plugin: "AxisProfilePlugin",
          vertical_plot_id: ids.mdc,
          horizontal_plot_id: ids.edc,
        },
        { plugin: "IntersectionSumPlugin", output_plot_id: ids.intersection },
      ] satisfies EventConfig[],
      initialSelections: (config: PlotConfig): SelectionBase[] =>
        [
          centredSelection(
            config.yValues,
            1,
            "energy-selection",
            COLOURS.energy,
          ),
          centredSelection(config.xValues, 0, "angle-selection", COLOURS.angle),
        ].filter((selection) => selection !== null),
      /** One selection of each type */
      selectionOptions: {
        verticalAxis: 1,
        horizontalAxis: 1,
      } satisfies SelectionOptions,
    },
  };
}

/**
 * The range covering `fraction` of the span of the finite values in `data`, centred
 * on the middle of that span, or null if `data` has no finite values.
 */
export function centredRange(
  data: ArrayLike<number>,
  fraction = SELECTION_FRACTION,
): { start: number; length: number } | null {
  let min = Number.POSITIVE_INFINITY;
  let max = Number.NEGATIVE_INFINITY;
  for (let i = 0; i < data.length; i++) {
    const value = data[i];
    if (Number.isFinite(value)) {
      min = Math.min(min, value);
      max = Math.max(max, value);
    }
  }
  if (min > max) return null;
  const length = (max - min) * fraction;
  return { start: min + (max - min - length) / 2, length };
}

/**
 * An axial selection along `dimension`, covering {@link SELECTION_FRACTION} of the
 * axis values and centred on them, or null if there are no finite axis values.
 * Its id is `name`, so if the initial selections are sent again for the same plot
 * (e.g. when it remounts), the server replaces them instead of adding duplicates.
 */
function centredSelection(
  axisValues: { data: ArrayLike<number> } | undefined,
  dimension: 0 | 1,
  name: string,
  colour: string,
): AxialSelection | null {
  const range = axisValues && centredRange(axisValues.data);
  if (!range) return null;
  const selection = new AxialSelection(
    dimension === 0 ? [range.start, 0] : [0, range.start],
    range.length,
    dimension,
  );
  selection.id = name;
  selection.name = name;
  selection.colour = colour;
  return selection;
}
