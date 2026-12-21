import { render, screen, userEvent, within } from "@atlas/vitest-conf";
import type { UseQueryResult } from "@tanstack/react-query";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { QueueView } from "./QueueView";
import * as queueService from "../queue/queueService";
import type { TaskWithPosition } from "../../generated/queue";

// Uses the real table, to check the user's table setup survives navigating
// away from the queue (unmounting) and back, separately for each tab.

vi.mock("../queue/QueueStatusPanel", () => ({ QueueStatusPanel: () => null }));
vi.mock("../queue/QueueEstimatedRuntime", () => ({
  QueueEstimatedRuntime: () => null,
}));
vi.mock("../queue/PlanStatusPanel", () => ({ PlanStatusPanel: () => null }));

const task = (id: string, name: string, position: number) => ({
  user: null,
  id,
  position,
  status: "Queued",
  experiment: {
    name,
    instrument_session: `session-${id}`,
    sample: null,
    experiment_definition: { name: "plan", id: "1", data: {} },
  },
  blueapi_calls: [],
  kind: "Experiment",
  runtime: null,
  estimated_runtime: null,
});

const tasks = [
  task("1", "Bravo", 0),
  task("2", "Alpha", 1),
  task("3", "Charlie", 2),
];

// Experiment names in the order the table shows them
const shownNames = () =>
  screen
    .getAllByRole("row")
    .slice(1)
    .map(
      (row) => within(row).queryByText(/^(Alpha|Bravo|Charlie)$/)?.textContent,
    )
    .filter(Boolean);

// Sorting is disabled on the queue (it conflicts with reordering), so filter
const filterByName = async (
  user: ReturnType<typeof userEvent.setup>,
  text: string,
) => {
  await user.click(
    within(screen.getByRole("columnheader", { name: /^Name/ })).getByRole(
      "button",
      { name: "Column Actions" },
    ),
  );
  await user.click(screen.getByRole("menuitem", { name: "Filter by Name" }));
  await user.type(screen.getByPlaceholderText("Filter by Name"), text);
  await vi.waitFor(() => expect(shownNames()).toEqual([text]));
};

const sessionHeader = () =>
  screen.queryByRole("columnheader", { name: /Instrument Session/ });

describe("QueueView saved table state", () => {
  beforeEach(() => {
    sessionStorage.clear();
    vi.spyOn(queueService, "useQueueEvents").mockImplementation(() => {});
    vi.spyOn(queueService, "useGetTasks").mockReturnValue({
      data: tasks,
      isPending: false,
      isFetching: false,
      error: null,
    } as unknown as UseQueryResult<TaskWithPosition[], Error>);
    vi.spyOn(queueService, "useMoveTask").mockReturnValue({
      mutate: vi.fn(),
    } as unknown as ReturnType<typeof queueService.useMoveTask>);
    vi.spyOn(queueService, "useCancelTasks").mockReturnValue({
      mutate: vi.fn(),
      isPending: false,
    } as unknown as ReturnType<typeof queueService.useCancelTasks>);
  });

  it("shows tasks in queue order to start with", () => {
    render(<QueueView displayMode="future" instrument="i15-1" />);
    expect(shownNames()).toEqual(["Bravo", "Alpha", "Charlie"]);
  });

  it("keeps column filters after navigating away and back", async () => {
    const user = userEvent.setup();
    const { unmount } = render(
      <QueueView displayMode="future" instrument="i15-1" />,
    );
    await filterByName(user, "Alpha");
    unmount();

    render(<QueueView displayMode="future" instrument="i15-1" />);
    expect(screen.getByPlaceholderText("Filter by Name")).toHaveValue("Alpha");
    expect(shownNames()).toEqual(["Alpha"]);
  });

  it("keeps the search after navigating away and back", async () => {
    const user = userEvent.setup();
    const { unmount } = render(
      <QueueView displayMode="future" instrument="i15-1" />,
    );
    await user.click(screen.getByRole("button", { name: "Show/Hide search" }));
    await user.type(screen.getByPlaceholderText("Search"), "Charlie");
    await vi.waitFor(() => expect(shownNames()).toEqual(["Charlie"]));
    unmount();

    render(<QueueView displayMode="future" instrument="i15-1" />);
    expect(screen.getByPlaceholderText("Search")).toHaveValue("Charlie");
    expect(shownNames()).toEqual(["Charlie"]);
  });

  it("keeps hidden columns after navigating away and back, including through reordering", async () => {
    const user = userEvent.setup();
    const { unmount } = render(
      <QueueView displayMode="future" instrument="i15-1" />,
    );
    await user.click(
      within(sessionHeader()!).getByRole("button", { name: "Column Actions" }),
    );
    await user.click(
      screen.getByRole("menuitem", { name: "Hide Instrument Session column" }),
    );
    expect(sessionHeader()).not.toBeInTheDocument();

    // Reordering forces its own columns on and off, but not the user's choices
    await user.click(screen.getByRole("button", { name: "Reorder queue" }));
    await user.click(screen.getByRole("button", { name: "Exit ordering" }));
    expect(sessionHeader()).not.toBeInTheDocument();
    unmount();

    render(<QueueView displayMode="future" instrument="i15-1" />);
    expect(sessionHeader()).not.toBeInTheDocument();
    expect(
      screen.getByRole("columnheader", { name: /^Name/ }),
    ).toBeInTheDocument();
  });

  it("keeps each tab's setup separate", async () => {
    const user = userEvent.setup();
    const { unmount } = render(
      <QueueView displayMode="future" instrument="i15-1" />,
    );
    await filterByName(user, "Alpha");
    unmount();

    render(<QueueView displayMode="all" instrument="i15-1" />);
    expect(shownNames()).toEqual(["Bravo", "Alpha", "Charlie"]);
  });

  it("switches setup when the same view is reused for another tab", async () => {
    // Routes rendering the same component can reuse it with new props
    const user = userEvent.setup();
    const { rerender } = render(
      <QueueView displayMode="future" instrument="i15-1" />,
    );
    await filterByName(user, "Alpha");

    rerender(<QueueView displayMode="all" instrument="i15-1" />);
    expect(shownNames()).toEqual(["Bravo", "Alpha", "Charlie"]);

    rerender(<QueueView displayMode="future" instrument="i15-1" />);
    expect(shownNames()).toEqual(["Alpha"]);
  });
});
