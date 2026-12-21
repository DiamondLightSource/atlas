import { render, screen, userEvent } from "@atlas/vitest-conf";
import {
  loadSavedTab,
  SavedTabRedirect,
  savedTabStorageKey,
  saveTab,
  TabbedPanel,
  type TabbedPanelProps,
  type TabDescription,
} from "./TabbedRoute";
import {
  createMemoryRouter,
  Link,
  Outlet,
  RouterProvider,
} from "react-router-dom";

describe("TabbedRoute", () => {
  const props: TabbedPanelProps = {
    tabs: [
      { label: "Diffraction", path: "diff" },
      { label: "Imaging", path: "img" },
    ],
    basePath: "/experiment",
  };

  const testRouter = createMemoryRouter(
    [
      {
        path: "/experiment",
        element: <TabbedPanel {...props} />,
        children: [
          {
            path: "diff",
            element: <div>Diffraction Panel</div>,
          },
          {
            path: "img",
            element: <div>Imaging Panel</div>,
          },
        ],
      },
    ],
    {
      initialEntries: ["/experiment/img"],
    },
  );

  /**
   * Renders our component under test within a RouterProvider,
   * with Imaging as initial route */
  beforeEach(() => render(<RouterProvider router={testRouter} />));

  it("renders a tab element for each tab in props", () => {
    props.tabs.forEach((tab) => {
      const element = screen.getByRole("tab", { name: tab.label });
      expect(element).toBeVisible();
    });
  });

  it("selects tab based on URL", () => {
    expect(screen.getByRole("tab", { name: "Diffraction" })).toHaveAttribute(
      "aria-selected",
      "false",
    );
    expect(screen.getByRole("tab", { name: "Imaging" })).toHaveAttribute(
      "aria-selected",
      "true",
    );
  });

  it("navigates when tab is clicked", async () => {
    const diffractionTab = screen.getByRole("tab", { name: "Diffraction" });
    const user = userEvent.setup();
    await user.click(diffractionTab);

    expect(diffractionTab).toHaveAttribute("aria-selected", "true");
    expect(screen.getByText("Diffraction Panel")).toBeVisible();
  });
});

const tabs: TabDescription[] = [
  { label: "Alpha", path: "alpha" },
  { label: "Beta", path: "beta" },
  { label: "Gamma", path: "gamma" },
];
const storageKey = savedTabStorageKey("experiment");

/** Mimics the app: a nav menu, a tabbed section that saves its tab, and another view */
function renderApp(initialPath = "/experiment", saveTabs = true) {
  const router = createMemoryRouter(
    [
      {
        path: "/",
        element: (
          <>
            <Link to="/experiment">Experiment view</Link>
            <Link to="/other">Other view</Link>
            <Outlet />
          </>
        ),
        children: [
          {
            path: "experiment",
            element: (
              <TabbedPanel
                basePath="/experiment"
                tabs={tabs}
                storageKey={saveTabs ? storageKey : undefined}
              />
            ),
            children: [
              {
                index: true,
                element: (
                  <SavedTabRedirect tabs={tabs} storageKey={storageKey} />
                ),
              },
              ...tabs.map((tab) => ({
                path: tab.path,
                element: <div>{tab.label} panel</div>,
              })),
            ],
          },
          { path: "other", element: <div>Other panel</div> },
        ],
      },
    ],
    { initialEntries: [initialPath] },
  );
  render(<RouterProvider router={router} />);
  return router;
}

const expectSelected = (label: string) =>
  expect(screen.getByRole("tab", { name: label })).toHaveAttribute(
    "aria-selected",
    "true",
  );

describe("saved tabs", () => {
  beforeEach(() => sessionStorage.clear());
  afterEach(() => vi.restoreAllMocks());

  it("opens the first tab when no tab is saved", () => {
    renderApp();
    expectSelected("Alpha");
    expect(screen.getByText("Alpha panel")).toBeVisible();
  });

  it("saves the selected tab in session storage", async () => {
    renderApp();
    await userEvent.setup().click(screen.getByRole("tab", { name: "Gamma" }));
    expect(sessionStorage.getItem(storageKey)).toBe("gamma");
  });

  it("saves a tab opened directly by URL", () => {
    renderApp("/experiment/beta");
    expect(sessionStorage.getItem(storageKey)).toBe("beta");
  });

  it("re-opens the saved tab when returning from another view", async () => {
    renderApp();
    const user = userEvent.setup();

    await user.click(screen.getByRole("tab", { name: "Gamma" }));
    await user.click(screen.getByRole("link", { name: "Other view" }));
    expect(screen.getByText("Other panel")).toBeVisible();
    expect(screen.queryByRole("tab")).not.toBeInTheDocument();

    await user.click(screen.getByRole("link", { name: "Experiment view" }));
    expectSelected("Gamma");
    expect(screen.getByText("Gamma panel")).toBeVisible();
  });

  it("re-opens a tab saved earlier in the session", () => {
    sessionStorage.setItem(storageKey, "beta");
    const router = renderApp();
    expect(router.state.location.pathname).toBe("/experiment/beta");
    expectSelected("Beta");
  });

  it("falls back to the first tab if the saved tab no longer exists", () => {
    sessionStorage.setItem(storageKey, "removed");
    const router = renderApp();
    expect(router.state.location.pathname).toBe("/experiment/alpha");
    expectSelected("Alpha");
  });

  it("does not save tabs when no storage key is given", async () => {
    renderApp("/experiment", false);
    await userEvent.setup().click(screen.getByRole("tab", { name: "Beta" }));
    expect(sessionStorage.getItem(storageKey)).toBeNull();
  });

  it("keeps saved tabs for different sections separate", () => {
    saveTab(savedTabStorageKey("experiment"), "beta");
    saveTab(savedTabStorageKey("settings"), "general");
    expect(loadSavedTab(savedTabStorageKey("experiment"))).toBe("beta");
    expect(loadSavedTab(savedTabStorageKey("settings"))).toBe("general");
  });

  it("still works when session storage is unavailable", async () => {
    vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
      throw new Error("denied");
    });
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new Error("denied");
    });

    renderApp();
    expectSelected("Alpha");
    await userEvent.setup().click(screen.getByRole("tab", { name: "Beta" }));
    expectSelected("Beta");
  });
});
