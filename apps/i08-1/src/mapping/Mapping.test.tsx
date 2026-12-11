import { act, render, screen, userEvent } from "@atlas/vitest-conf";
import type { RunPlanButtonProps } from "@atlas/blueapi-ui";
import {
  RectangularSelection,
  type ImagePlotProps,
} from "@diamondlightsource/davidia";
import { Mapping } from "./Mapping";

const { mockRunPlan, plotProps } = vi.hoisted(() => ({
  mockRunPlan: vi.fn(),
  // latest props given to each rendered plot, keyed by its stand-in element
  plotProps: new WeakMap<Element, ImagePlotProps>(),
}));

// davidia plots need WebGL, so stand in a div that exposes the plot's props
vi.mock("@diamondlightsource/davidia", async importOriginal => ({
  ...(await importOriginal<typeof import("@diamondlightsource/davidia")>()),
  ImagePlot: (props: ImagePlotProps) => (
    <div
      data-testid="image-plot"
      ref={el => {
        if (el) plotProps.set(el, props);
      }}
    />
  ),
}));

vi.mock("@atlas/instrument-session", () => ({
  useInstrumentSession: () => ({ instrumentSession: "cm12345-1" }),
}));

// stand in for submitting to blueapi, recording what the button would run
vi.mock("@atlas/blueapi-ui", () => ({
  RunPlanButton: (props: RunPlanButtonProps) => (
    <button onClick={() => mockRunPlan(props)}>Run</button>
  ),
}));

/** Props of the first (ROI) map */
function roiMap(): ImagePlotProps {
  return plotProps.get(screen.getAllByTestId("image-plot")[0])!;
}

/** Simulate drawing/dragging an ROI's rectangle on the first map */
function moveRoi(
  index: number,
  start: [number, number],
  lengths: [number, number],
) {
  const selection = new RectangularSelection(start, lengths);
  selection.id = roiMap().selections![index].id;
  act(() => {
    roiMap().updateSelection!(selection);
  });
}

function regionItems() {
  return screen.getAllByRole("button", { name: /^ROI \d+/ });
}

async function setNumber(
  user: ReturnType<typeof userEvent.setup>,
  label: string,
  value: string,
) {
  const input = screen.getByLabelText(label);
  await user.clear(input);
  await user.type(input, `${value}{Enter}`);
}

describe("Mapping", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("starts with no regions or scan details", () => {
    render(<Mapping />);
    expect(screen.queryAllByRole("button", { name: /^ROI/ })).toHaveLength(0);
    expect(
      screen.getByText("Add or select a region to edit its scan"),
    ).toBeInTheDocument();
    expect(roiMap().selections).toHaveLength(0);
  });

  it("adds an ROI with default scan parameters", async () => {
    const user = userEvent.setup();
    render(<Mapping />);

    await user.click(screen.getByRole("button", { name: "Add ROI" }));

    const items = regionItems();
    expect(items).toHaveLength(1);
    expect(items[0]).toHaveTextContent("ROI 0");
    expect(items[0]).toHaveTextContent("5x5 μm at [0,0]");
    expect(screen.getByLabelText("X points")).toHaveValue("10");
    expect(screen.getByLabelText("Y points")).toHaveValue("10");
    expect(screen.getByLabelText("Detector exposure (s)")).toHaveValue("1");
  });

  it("plots each ROI on the first map, dashing unselected ones", async () => {
    const user = userEvent.setup();
    render(<Mapping />);

    await user.click(screen.getByRole("button", { name: "Add ROI" }));
    await user.click(screen.getByRole("button", { name: "Add ROI" }));

    const [first, second] = roiMap().selections!;
    expect(first.name).toBe("ROI 0");
    expect(second.name).toBe("ROI 1");
    expect(first.colour).not.toBe(second.colour);
    // newly added ROI is selected
    expect(first.asDashed).toBe(true);
    expect(second.asDashed).toBe(false);
  });

  it("summarises the region drawn on the map under Regions", async () => {
    const user = userEvent.setup();
    render(<Mapping />);
    await user.click(screen.getByRole("button", { name: "Add ROI" }));

    moveRoi(0, [0.001, -0.002], [0.01, 0.004]);

    expect(regionItems()[0]).toHaveTextContent("10x4 μm at [1,-2]");
  });

  it("selects an ROI when its rectangle is moved on the map", async () => {
    const user = userEvent.setup();
    render(<Mapping />);
    await user.click(screen.getByRole("button", { name: "Add ROI" }));
    await user.click(screen.getByRole("button", { name: "Add ROI" }));

    moveRoi(0, [0, 0], [0.002, 0.002]);

    const [first, second] = regionItems();
    expect(first).toHaveClass("Mui-selected");
    expect(second).not.toHaveClass("Mui-selected");
    expect(roiMap().selections![0].asDashed).toBe(false);
  });

  it("shows the scan details of the selected ROI", async () => {
    const user = userEvent.setup();
    render(<Mapping />);
    await user.click(screen.getByRole("button", { name: "Add ROI" }));
    await setNumber(user, "X points", "25");
    await setNumber(user, "Detector exposure (s)", "0.2");

    await user.click(screen.getByRole("button", { name: "Add ROI" }));
    expect(screen.getByLabelText("X points")).toHaveValue("10");
    expect(screen.getByLabelText("Detector exposure (s)")).toHaveValue("1");

    await user.click(regionItems()[0]);
    expect(screen.getByLabelText("X points")).toHaveValue("25");
    expect(screen.getByLabelText("Detector exposure (s)")).toHaveValue("0.2");
  });

  it("submits a panda_scan of the selected ROI", async () => {
    const user = userEvent.setup();
    render(<Mapping />);
    await user.click(screen.getByRole("button", { name: "Add ROI" }));
    moveRoi(0, [0.001, -0.002], [0.01, 0.004]);
    await setNumber(user, "X points", "25");
    await setNumber(user, "Y points", "15");
    await setNumber(user, "Detector exposure (s)", "0.2");

    await user.click(screen.getByRole("button", { name: "Run" }));

    expect(mockRunPlan).toHaveBeenCalledExactlyOnceWith({
      name: "panda_scan",
      instrumentSession: "cm12345-1",
      params: {
        start: expect.closeTo(0.001),
        stop: expect.closeTo(0.011),
        start_slow: expect.closeTo(-0.002),
        stop_slow: expect.closeTo(0.002),
        num_fast: 25,
        num_slow: 15,
        exposure: 0.2,
      },
    });
  });
});
