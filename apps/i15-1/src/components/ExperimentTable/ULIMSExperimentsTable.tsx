import { useQuery } from "@apollo/client/react";
import { Button, Stack, Typography, useTheme } from "@mui/material";
import {
  MaterialReactTable,
  useMaterialReactTable,
} from "material-react-table";
import type { TypedDocumentNode } from "@apollo/client";
import { columns, type ExperimentTableData } from "./columns";
import { useLocation } from "react-router-dom";
import { useEffect, useMemo, useState } from "react";
import QueueIcon from "@mui/icons-material/Queue";
import ErrorIcon from "@mui/icons-material/Error";
import { useSumbitQueueTasks } from "../../queue/queueService";
import { getSessionPlaylistQuery } from "../../graphql/getSessionPlaylistQuery";
import { type ExperimentNode } from "../../graphql/getSessionPlaylistQueryTyped";
import type {
  GetSessionPlaylistQueryVariables,
  GetSessionPlaylistQuery,
} from "../../graphql/getSessionPlaylistQuery.generated";
import type { ExperimentDefinition, Sample } from "../../../generated/queue";
import { ROBOT_TABLE_NAME } from "../PucksTable/PucksTable";
import { diamondFillParentTableProps } from "../diamondTableProps";
import { visitTextToVisit } from "@atlas/app-shell";
import { useInstrumentSession } from "@atlas/instrument-session";
import { FeedbackSnackbar, type SeverityLevel } from "@atlas/blueapi-ui";

export type ExperimentDefinitionData = {
  q_max: number;
  frames: number;
  beam_energy: number;
  time_per_pdf: number;
  focused_beam_size: number;
  list_of_temperatures: number[];
  ramp_rate: number;
  settle_time: number;
};

export type SampleData = {
  density: number;
  capillary: string;
  composition: string;
  packing_fraction: number;
};

const convertNodeToTableData = (
  node: ExperimentNode<SampleData, ExperimentDefinitionData>,
): ExperimentTableData => ({
  experiment: node,
  experimentName: node.name,
  sampleName: node.sample.name,
  density: node.sample.data.density,
  composition: node.sample.data.composition,
  capillary: node.sample.data.capillary,
  packingFraction: node.sample.data.packing_fraction,
  beamEnergy: node.experimentDefinition.data.beam_energy,
  timePerPDF: node.experimentDefinition.data.time_per_pdf,
  beamSize: node.experimentDefinition.data.focused_beam_size,
  qMax: node.experimentDefinition.data.q_max,
  frames: node.experimentDefinition.data.frames,
  listOfTemperatures: node.experimentDefinition.data.list_of_temperatures,
  rampRate: node.experimentDefinition.data.ramp_rate,
  settleTime: node.experimentDefinition.data.settle_time,
});

const GET_EXPERIMENTS: TypedDocumentNode<
  GetSessionPlaylistQuery,
  GetSessionPlaylistQueryVariables
> = getSessionPlaylistQuery;

export function ExperimentList() {
  const location = useLocation();
  const { instrumentSession } = useInstrumentSession();
  const submitTasksMutation = useSumbitQueueTasks();

  async function submitQueueTasks(selected: ExperimentTableData[]) {
    await submitTasksMutation.mutateAsync({
      experiments: selected.map((exp) => ({
        name: exp.experiment.name,
        experiment_definition: exp.experiment
          .experimentDefinition as ExperimentDefinition,
        sample: exp.experiment.sample as Sample,
        instrument_session:
          exp.experiment.sample.instrumentSessions?.[0]?.instrumentSessionReference?.toLowerCase() ??
          "",
      })),
    });
  }

  const visit = visitTextToVisit(instrumentSession ?? "cm0-0");
  const hasVisit = !!visit;

  const [paginationError, setPaginationError] = useState<Error>();
  const {
    data,
    loading,
    error: queryError,
    fetchMore,
  } = useQuery(GET_EXPERIMENTS, {
    skip: !visit,
    variables: {
      proposal: visit?.proposalNumber ?? 0,
      session: visit?.number ?? 0,
      first: 50,
    },
    fetchPolicy: "cache-and-network",
    notifyOnNetworkStatusChange: true,
    context: { pathname: location.pathname },
  });

  useEffect(() => {
    setPaginationError(undefined);
  }, [visit?.proposalNumber, visit?.number]);

  const hasNextPage = data?.experiments?.pageInfo?.hasNextPage;
  const endCursor = data?.experiments?.pageInfo?.endCursor;

  useEffect(() => {
    if (
      !hasVisit ||
      loading ||
      queryError ||
      paginationError ||
      !hasNextPage ||
      !endCursor
    ) {
      return;
    }

    void fetchMore({
      variables: { after: endCursor },
      updateQuery: (previous, { fetchMoreResult }) => {
        if (!previous.experiments || !fetchMoreResult.experiments) {
          return previous;
        }

        return {
          ...previous,
          experiments: {
            ...fetchMoreResult.experiments,
            edges: [
              ...previous.experiments.edges,
              ...fetchMoreResult.experiments.edges,
            ],
          },
        };
      },
    }).catch((error: Error) => setPaginationError(error));
  }, [
    hasVisit,
    visit?.proposalNumber,
    visit?.number,
    loading,
    queryError,
    paginationError,
    hasNextPage,
    endCursor,
    fetchMore,
  ]);

  const error = queryError ?? paginationError;
  // True while any page is in flight, or between pages of the fetchMore loop
  // (when `loading` briefly drops to false but more pages remain). Ignored on
  // error so a failed page doesn't leave "Add all" disabled forever.
  const stillPaginating = loading || (!!hasNextPage && !error);
  const experiments = data?.experiments?.edges || [];

  const typedExperiments = experiments as {
    node: ExperimentNode<SampleData, ExperimentDefinitionData>;
  }[];

  const flatExperiments = useMemo(() => {
    return (typedExperiments ?? []).map((edge) =>
      convertNodeToTableData(edge.node),
    );
  }, [typedExperiments]);

  const experimentNotQueueable = (experiment: ExperimentTableData) => {
    const container = experiment.experiment?.sample?.container;
    if (container == null) {
      return "Sample is not in a container";
    }
    if (
      container.parent == null ||
      container.parent.name !== ROBOT_TABLE_NAME
    ) {
      return "Sample container is not mounted on the robot table";
    }

    return "";
  };

  // Skeleton placeholder rows have no data, so would all read as invalid;
  // don't flag them. They stay unqueueable so they can't be selected/submitted.
  const isPlaceholderRow = loading && !data;
  const experimentWarning = (experiment: ExperimentTableData) =>
    isPlaceholderRow ? "" : experimentNotQueueable(experiment);

  const isExperimentQueueable = (experiment: ExperimentTableData): boolean => {
    return experimentNotQueueable(experiment) ? false : true;
  };

  const theme = useTheme();

  const [openSnackbar, setOpenSnackbar] = useState<boolean>(false);
  const [msg, setMsg] = useState<string>("");
  const [severity, setSeverity] = useState<SeverityLevel>("info");

  const table = useMaterialReactTable({
    columns,
    data: flatExperiments,
    ...diamondFillParentTableProps,
    enableColumnResizing: true,
    layoutMode: "grid", // Because enabling column resizing automatically makes this default to "grid-no-grow"
    initialState: {
      pagination: { pageIndex: 0, pageSize: 25 },
      columnVisibility: {
        capillary: false,
        frames: false,
        rampRate: false,
        settleTime: false,
      },
    },
    enableColumnOrdering: true,
    enableColumnDragging: false,
    enableRowOrdering: false,
    enableRowDragging: false,
    enableRowSelection: (row) => isExperimentQueueable(row.original), // Disables selection of invalid rows from check box
    // Nothing to select while loading or when there are no rows.
    muiSelectAllCheckboxProps: { disabled: flatExperiments.length === 0 },
    muiSelectCheckboxProps: ({ row }) => {
      const experimentErrorMessage = experimentWarning(row.original);

      if (experimentErrorMessage === "") {
        return {};
      }

      return {
        disabled: true,
        icon: <ErrorIcon titleAccess={experimentErrorMessage} />,
        checkedIcon: <ErrorIcon titleAccess={experimentErrorMessage} />,
      };
    },
    enableSorting: false,
    enableDensityToggle: false,
    enableFullScreenToggle: false,
    muiTableBodyRowProps: ({ row }) => {
      const experimentErrorMessage = experimentWarning(row.original);

      return {
        hover: false,
        sx: experimentErrorMessage
          ? { backgroundColor: theme.palette.warning.light }
          : undefined,
        title: experimentErrorMessage ? experimentErrorMessage : undefined,
      };
    },
    renderTopToolbarCustomActions: ({ table }) => {
      const selectedCount = table.getSelectedRowModel().rows.length;

      const handleClick = async (selected: number) => {
        let selectedRows: ExperimentTableData[];
        let successMsg: string;
        if (selected > 0) {
          console.log("Add selected");
          selectedRows = table
            .getSelectedRowModel()
            .rows.map((row) => row.original);
          successMsg = `${selected} task(s) added to queue`;
        } else {
          console.log("Add all");
          table.toggleAllRowsSelected(true);
          // Filtering still needed as getPrePaginationRowModel will get all rows
          // even the ones that at this point are not checked.
          selectedRows = table
            .getPrePaginationRowModel()
            .rows.map((row) => row.original)
            .filter((row) => isExperimentQueueable(row)); // Filter out the invalid rows
          successMsg = `All tasks (${selectedRows.length}) added to queue`;
        }
        try {
          await submitQueueTasks(selectedRows);
          setSeverity("success");
          setMsg(successMsg);
        } catch (error) {
          console.error(`Could not submit selected tasks to queue: ${error}`);
          setSeverity("error");
          setMsg(`Could not submit selected tasks to queue.\n${error}`);
        }
        setOpenSnackbar(true);
        console.log(`Rows added: ${JSON.stringify(selectedRows)}`);
      };

      return (
        <Stack
          direction="row"
          spacing={2}
          alignItems="center"
          justifyContent="space-between"
          width="100%"
        >
          <Typography variant="h6" component="h1" textAlign={"left"}>
            Experiment Playlist
          </Typography>

          {selectedCount > 0 ? (
            <Button
              variant="contained"
              color="primary"
              startIcon={<QueueIcon />}
              disabled={
                flatExperiments.length === 0 || submitTasksMutation.isPending
              }
              onClick={async () => handleClick(selectedCount)}
            >
              Add selected {selectedCount} to queue
            </Button>
          ) : (
            <Button
              variant="contained"
              startIcon={<QueueIcon />}
              // Disabled until every page has loaded, otherwise "Add all"
              // would only queue the rows fetched so far.
              disabled={
                flatExperiments.length === 0 ||
                stillPaginating ||
                submitTasksMutation.isPending
              }
              onClick={async () => handleClick(selectedCount)}
            >
              Add all to queue
            </Button>
          )}
        </Stack>
      );
    },

    state: {
      showSkeletons: loading && !data,
      showProgressBars: loading && !!data,
      showAlertBanner: !!error,
    },
    muiToolbarAlertBannerProps: error
      ? {
          color: "error",
          children: `Error: ${error.message}`,
        }
      : undefined,
  });

  return (
    <>
      <MaterialReactTable table={table} />
      <FeedbackSnackbar
        open={openSnackbar}
        setOpen={setOpenSnackbar}
        message={msg}
        severity={severity}
      />
    </>
  );
}
