import { Navigate, type RouteObject } from "react-router-dom";
import {
  createRouter,
  sanitisePath,
  type Section,
  type RouterProps,
} from "./Router";
import { Layout } from "./Layout";
import React from "react";
import { SavedTabRedirect, TabbedPanel } from "./TabbedRoute";
import { AuthGuard } from "./AuthGuard";

describe("createRouter", () => {
  const props: RouterProps = {
    title: "test",
    navigation: [
      {
        sections: [
          {
            name: "route1",
            path: "r1",
            icon: <div />,
            pages: [
              { name: "1A", element: <div test-data="1a" /> },
              { name: "1B", element: <div test-data="1b" /> },
            ],
          },
          {
            name: "route2",
            isProtected: true,
            path: "r2",
            icon: <div />,
            pages: [
              { name: "2A", element: <div test-data="2a" /> },
              { name: "2B", element: <div test-data="2b" /> },
              { name: "2C", element: <div test-data="2c" /> },
            ],
          },
          {
            name: "Route 3",
            icon: <div />,
            pages: [{ name: "3A", element: <div test-data="3a" /> }],
          },
        ],
      },
    ],
  };

  const router = createRouter(props);

  it("creates a root element with Layout component", () => {
    const root: RouteObject = router.routes[0];
    expect(root.path).toEqual("/");
    expect(getReactElement(root.element).type).toBe(Layout);
  });

  it("sets all given routes as children of the root element", () => {
    const root = router.routes[0];
    const children: RouteObject[] = root.children!.filter(
      (child) => !child.index,
    ); // there is an additional index route, tested elsewhere

    expect(children.length).toEqual(props.navigation[0].sections.length);
  });

  it("adds an index route which redirects to our first route", () => {
    const root: RouteObject = router.routes[0];

    // find all children with the index properties
    const indexRoute = root.children!.filter((child) => child.index)!;

    // there's only one
    expect(indexRoute.length).toBe(1);

    // it has a Navigate element, pointing to the first given route's path, with the replace prop
    const indexElement = getReactElement(indexRoute[0].element);
    expect(indexElement.type).toBe(Navigate);
    expect(indexElement.props).toEqual({
      to: "/r1",
      replace: true,
    });
  });

  /**
   * Helper to find the original section from the RouteObject
   * and see whether it's protected */
  const isProtected = (route: RouteObject) => {
    const path = route.path!;
    console.log("Finding section with path", path);
    const section = props.navigation
      .flatMap((group) => group.sections)
      .find((section) => section.path === path);

    return section?.isProtected;
  };

  it("creates child routes with TabbedPanel element, wrapped in AuthGuard if protected", () => {
    const children: RouteObject[] = router.routes[0].children!.filter(
      (child) => !child.index,
    );

    children.forEach((child) => {
      const element = getReactElement(child.element);
      if (isProtected(child)) {
        expect(element.type).toBe(AuthGuard);
      } else {
        expect(element.type).toBe(TabbedPanel);
      }

      // TODO: test props: basePath, tabs
    });
  });

  it("adds an index route to each non-index child, redirecting to first panel", () => {
    const children = router.routes[0].children!.filter((child) => !child.index);
    children.forEach((child) => {
      const indexRoutes: RouteObject[] = child.children?.filter(
        (child) => child.index,
      )!;
      expect(indexRoutes.length).toBe(1);
      const indexElement = getReactElement(indexRoutes[0].element);
      expect(indexElement.type).toBe(Navigate);

      const route: Section = props.navigation[0].sections.find(
        (r) => child.path === (r.path ?? sanitisePath(r.name)),
      )!;

      const firstPanel = route.pages[0];
      const expectedPath = firstPanel.path ?? sanitisePath(firstPanel.name);
      expect(indexElement.props).toEqual({
        to: expectedPath,
        replace: true,
      });
    });
  });

  it("saves tabs only for sections with persistTab", () => {
    const persistRouter = createRouter({
      title: "test",
      navigation: [
        {
          sections: [
            {
              name: "Experiment",
              path: "experiment",
              icon: <div />,
              persistTab: true,
              pages: [
                { name: "Alpha", element: <div /> },
                { name: "Beta", element: <div /> },
              ],
            },
            {
              name: "Settings",
              path: "settings",
              icon: <div />,
              pages: [{ name: "General", element: <div /> }],
            },
          ],
        },
      ],
    });
    const [persisted, plain] = persistRouter.routes[0].children!.filter(
      (child) => !child.index,
    );

    const persistedPanel = getReactElement(persisted.element);
    expect(persistedPanel.type).toBe(TabbedPanel);
    expect(persistedPanel.props).toMatchObject({
      storageKey: "atlas:saved-tab:experiment",
    });
    const persistedIndex = getReactElement(
      persisted.children!.find((child) => child.index)!.element,
    );
    expect(persistedIndex.type).toBe(SavedTabRedirect);
    expect(persistedIndex.props).toEqual({
      tabs: [
        { label: "Alpha", path: "alpha" },
        { label: "Beta", path: "beta" },
      ],
      storageKey: "atlas:saved-tab:experiment",
    });

    const plainPanel = getReactElement(plain.element);
    expect(plainPanel.props).toMatchObject({ storageKey: undefined });
    const plainIndex = getReactElement(
      plain.children!.find((child) => child.index)!.element,
    );
    expect(plainIndex.type).toBe(Navigate);
  });

  it("derives paths from route names if not explicitly given", () => {
    const children = router.routes[0].children!.filter((child) => !child.index);
    // the third route has no path
    const expectedPath = sanitisePath(props.navigation[0].sections[2].name);
    const route3 = children.filter((child) => child.path === expectedPath)[0];
    expect(route3).toBeDefined();
  });
});

function getReactElement(el: unknown) {
  if (!React.isValidElement(el)) {
    throw new Error("Not a React element");
  }
  return el;
}
