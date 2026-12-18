import { render, screen } from "@atlas/vitest-conf";
import { MemoryRouter } from "react-router-dom";
import { PuckPositions } from "./PuckPositions";

import * as apollo from "@apollo/client/react";
import { describe, it, expect, vi, beforeEach, type Mock } from "vitest";

vi.mock("@apollo/client/react", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@apollo/client/react")>();
  return {
    ...actual,
    useQuery: vi.fn(),
    useMutation: vi.fn(),
  };
});

const mockedUseQuery = apollo.useQuery as unknown as Mock;
const mockedUseMutation = apollo.useMutation as unknown as Mock;

function getOperationName(document: unknown): string | undefined {
  if (!document || typeof document !== "object") {
    return undefined;
  }

  const definitions = (
    document as {
      definitions?: Array<{
        kind?: string;
        name?: { value?: string };
      }>;
    }
  ).definitions;

  const operationDefinition = definitions?.find(
    (definition) => definition.kind === "OperationDefinition",
  );

  return operationDefinition?.name?.value;
}

function setupMutationFixture(operationNames: string[]) {
  const byOperation = Object.fromEntries(
    operationNames.map((name) => [name, vi.fn()]),
  ) as Record<string, Mock>;
  const fallbackMutate = vi.fn();

  mockedUseMutation.mockImplementation((document: unknown) => {
    const operationName = getOperationName(document);

    if (operationName && byOperation[operationName]) {
      return [byOperation[operationName], { loading: false }];
    }

    return [fallbackMutate, { loading: false }];
  });

  return { byOperation, fallbackMutate };
}

const mockContainersData = {
  containers: {
    edges: [
      {
        node: {
          id: "019fae86-1551-74f2-b876-f2b5dd4dbb43",
          name: "i15-1 Puck 1234",
          barcode: "i15-1_1234",
          type: {
            name: "i15-1 puck",
            numberOfContainerPositions: 0,
          },
          instrumentSessions: [
            {
              instrumentSessionReference: "CM44163-3",
            },
          ],
          parent: {
            name: "i15-1 robot table",
            id: "019fae86-9deb-7c71-ac6b-2a846f4f2bee",
          },
          positionInParent: {
            position: 1,
          },
        },
      },
      {
        node: {
          id: "019fae86-9deb-7c71-ac6b-2a846f4f2bee",
          name: "i15-1 robot table",
          barcode: "i15-1_robot_table",
          type: {
            name: "i15-1 robot table",
            numberOfContainerPositions: 20,
          },
          instrumentSessions: [],
          parent: null,
          positionInParent: null,
        },
      },
      {
        node: {
          id: "019fae9b-18b2-7430-ae82-7f6ee0acbf8f",
          name: "i15-1 cupboard 1",
          barcode: "i15-1_cupboard_1",
          type: {
            name: "i15-1 storage cupboard",
            numberOfContainerPositions: null,
          },
          instrumentSessions: [],
          parent: null,
          positionInParent: null,
        },
      },
      {
        node: {
          id: "019faee9-628d-7161-afe4-598a9c60534d",
          name: "i15-1 Puck 56789",
          barcode: "i15-1_56789",
          type: {
            name: "i15-1 puck",
            numberOfContainerPositions: 0,
          },
          instrumentSessions: [],
          parent: null,
          positionInParent: null,
        },
      },
    ],
  },
};

const renderComponent = () =>
  render(
    <MemoryRouter>
      <PuckPositions />
    </MemoryRouter>,
  );

describe("PucksPositions", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockedUseMutation.mockReturnValue([vi.fn(), { loading: false }]);
  });

  it("renders diagram correctly with all 20 puck positions shown", () => {
    mockedUseQuery.mockReturnValue({
      data: mockContainersData,
      loading: false,
      error: undefined,
    } as unknown as ReturnType<typeof apollo.useQuery>);
    renderComponent();

    expect(screen.getAllByTestId("puck-position-chip")).toHaveLength(20);
  });

  it("initialises diagram from parentPosition in data", () => {
    mockedUseQuery.mockReturnValue({
      data: mockContainersData,
      loading: false,
      error: undefined,
    } as unknown as ReturnType<typeof apollo.useQuery>);

    renderComponent();

    // Puck 1234 is Mounted (parent = robot table) with positionInParent.position = 1
    // So position 1 should render as success, all others as info
    const chips = screen.getAllByTestId("puck-position-chip");

    chips.forEach((chip) => {
      if (chip.textContent === "1") {
        expect(chip).toHaveClass("MuiChip-colorSuccess");
      } else {
        expect(chip).toHaveClass("MuiChip-colorInfo");
      }
    });
  });
});
