import { useState } from "react";
import type {
  MRT_ColumnFiltersState,
  MRT_ColumnOrderState,
  MRT_ColumnSizingState,
  MRT_ExpandedState,
  MRT_PaginationState,
  MRT_SortingState,
  MRT_VisibilityState,
} from "material-react-table";
import { useSessionStorageState } from "./useSessionStorageState";

/**
 * User-adjustable Material React Table state (filters, sorting, column
 * visibility/sizes/order, page size, expanded rows), kept in session storage
 * under `key` so a table looks the same when the user navigates away and back.
 *
 * The page number isn't kept: the data may have changed since, so the table
 * always opens on the first page.
 *
 * Merge `state` into the table's `state` and spread `handlers` into its
 * options. Defaults match MRT's own unless given in `defaults`, which replaces
 * `initialState` for these (controlled state overrides `initialState`).
 */
export function usePersistentTableState(
  key: string,
  defaults: {
    columnVisibility?: MRT_VisibilityState;
    pageSize?: number;
  } = {},
) {
  const prefix = `atlas:table:${key}`;
  const [columnFilters, setColumnFilters] =
    useSessionStorageState<MRT_ColumnFiltersState>(
      `${prefix}:columnFilters`,
      [],
    );
  const [globalFilter, setGlobalFilter] = useSessionStorageState<
    string | undefined
  >(`${prefix}:globalFilter`, undefined);
  const [sorting, setSorting] = useSessionStorageState<MRT_SortingState>(
    `${prefix}:sorting`,
    [],
  );
  const [columnVisibility, setColumnVisibility] =
    useSessionStorageState<MRT_VisibilityState>(
      `${prefix}:columnVisibility`,
      defaults.columnVisibility ?? {},
    );
  const [columnSizing, setColumnSizing] =
    useSessionStorageState<MRT_ColumnSizingState>(`${prefix}:columnSizing`, {});
  // Only controlled once changed: until then MRT works out the default order,
  // which includes its own display columns
  const [columnOrder, setColumnOrder] = useSessionStorageState<
    MRT_ColumnOrderState | undefined
  >(`${prefix}:columnOrder`, undefined);
  const onColumnOrderChange = (
    update:
      | MRT_ColumnOrderState
      | ((old: MRT_ColumnOrderState) => MRT_ColumnOrderState),
  ) =>
    setColumnOrder((old) =>
      typeof update === "function" ? update(old ?? []) : update,
    );
  const [pageSize, setPageSize] = useSessionStorageState<number>(
    `${prefix}:pageSize`,
    defaults.pageSize ?? 10,
  );
  // Tagged with the key so a reused table for another key starts on page one
  const [page, setPage] = useState({ key, pageIndex: 0 });
  const pagination: MRT_PaginationState = {
    pageIndex: page.key === key ? page.pageIndex : 0,
    pageSize,
  };
  const setPagination = (
    update:
      MRT_PaginationState | ((old: MRT_PaginationState) => MRT_PaginationState),
  ) => {
    const next = typeof update === "function" ? update(pagination) : update;
    setPage({ key, pageIndex: next.pageIndex });
    setPageSize(next.pageSize);
  };
  const [expanded, setExpanded] = useSessionStorageState<MRT_ExpandedState>(
    `${prefix}:expanded`,
    {},
  );
  const [showColumnFilters, setShowColumnFilters] =
    useSessionStorageState<boolean>(`${prefix}:showColumnFilters`, false);
  const [showGlobalFilter, setShowGlobalFilter] =
    useSessionStorageState<boolean>(`${prefix}:showGlobalFilter`, false);

  return {
    state: {
      columnFilters,
      globalFilter,
      sorting,
      columnVisibility,
      columnSizing,
      ...(columnOrder && { columnOrder }),
      pagination,
      expanded,
      showColumnFilters,
      showGlobalFilter,
    },
    // Column visibility is returned separately so it can be handed to other
    // hooks that also need to control it
    columnVisibility,
    setColumnVisibility,
    handlers: {
      onColumnFiltersChange: setColumnFilters,
      onGlobalFilterChange: setGlobalFilter,
      onSortingChange: setSorting,
      onColumnVisibilityChange: setColumnVisibility,
      onColumnSizingChange: setColumnSizing,
      onColumnOrderChange,
      onPaginationChange: setPagination,
      onExpandedChange: setExpanded,
      onShowColumnFiltersChange: setShowColumnFilters,
      onShowGlobalFilterChange: setShowGlobalFilter,
    },
  };
}
