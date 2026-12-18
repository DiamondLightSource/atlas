import type { TypedDocumentNode } from "@apollo/client";
import type {
  GetContainersForInstrumentQuery,
  GetContainersForInstrumentQueryVariables,
} from "../../graphql/getContainersForInstrumentQuery.generated";
import { getContainersForInstrumentQuery } from "../../graphql/getContainersForInstrumentQuery";
import type {
  AddPuckToTableMutation,
  AddPuckToTableMutationVariables,
} from "../../graphql/addPuckToTableMutation.generated";
import { addPuckToTableMutation } from "../../graphql/addPuckToTableMutation";
import type {
  RemovePuckFromTableMutation,
  RemovePuckFromTableMutationVariables,
} from "../../graphql/removePuckFromTableMutation.generated";
import { removePuckFromTableMutation } from "../../graphql/removePuckFromTableMutation";
import { useLocation } from "react-router-dom";
import { useQuery } from "@apollo/client/react";
import { useMemo } from "react";

export const ROBOT_TABLE_NAME = "i15-1 robot table";
export const INSTRUMENT_KEY = "I15-1";
export const PUCK_CONTAINER_TYPE = "i15-1 puck";

export type PuckMountStatus = "Mounted" | "Unmounted";

export type PuckTableData = {
  id: string;
  name: string;
  session: string;
  parentPosition: number | null;
  status: PuckMountStatus;
};

export const GET_CONTAINERS: TypedDocumentNode<
  GetContainersForInstrumentQuery,
  GetContainersForInstrumentQueryVariables
> = getContainersForInstrumentQuery;

export const ADD_PUCK_TO_TABLE: TypedDocumentNode<
  AddPuckToTableMutation,
  AddPuckToTableMutationVariables
> = addPuckToTableMutation;

export const REMOVE_PUCK_FROM_TABLE: TypedDocumentNode<
  RemovePuckFromTableMutation,
  RemovePuckFromTableMutationVariables
> = removePuckFromTableMutation;

export function useGetContainers() {
  const location = useLocation();
  const { data, loading, error } = useQuery(GET_CONTAINERS, {
    variables: {
      instrumentKeys: [INSTRUMENT_KEY],
    },
    fetchPolicy: "cache-and-network",
    context: { pathname: location.pathname },
  });
  const tableData = useMemo<PuckTableData[]>(() => {
    const edges = data?.containers.edges ?? [];

    return edges
      .filter((edge) => edge.node.type.name === PUCK_CONTAINER_TYPE)
      .map((edge) => ({
        id: String(edge.node.id),
        name: edge.node.name,
        session:
          edge.node.instrumentSessions[0]?.instrumentSessionReference ?? "",
        parentPosition: edge.node.positionInParent?.position ?? null,
        status:
          edge.node.parent?.name === ROBOT_TABLE_NAME ? "Mounted" : "Unmounted",
      }));
  }, [data]);
  return { data, loading, error, tableData };
}
