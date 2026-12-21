import { act, renderHook } from "@atlas/vitest-conf";
import { beforeEach, describe, expect, it } from "vitest";
import { usePersistentTableState } from "./usePersistentTableState";

describe("usePersistentTableState", () => {
  beforeEach(() => sessionStorage.clear());

  it("defaults to MRT's initial state", () => {
    const { result } = renderHook(() => usePersistentTableState("table"));
    expect(result.current.state).toEqual({
      columnFilters: [],
      globalFilter: undefined,
      sorting: [],
      columnVisibility: {},
      columnSizing: {},
      pagination: { pageIndex: 0, pageSize: 10 },
      expanded: {},
      showColumnFilters: false,
      showGlobalFilter: false,
    });
  });

  it("restores every piece of saved state after remounting", () => {
    const first = renderHook(() => usePersistentTableState("table"));
    const { handlers } = first.result.current;
    act(() => {
      handlers.onColumnFiltersChange([{ id: "status", value: "Queued" }]);
      handlers.onGlobalFilterChange("sample");
      handlers.onSortingChange([{ id: "name", desc: true }]);
      handlers.onColumnVisibilityChange({ density: false });
      handlers.onColumnSizingChange({ name: 200 });
      handlers.onPaginationChange({ pageIndex: 2, pageSize: 25 });
      handlers.onExpandedChange({ "task-1": true });
      handlers.onShowColumnFiltersChange(true);
      handlers.onShowGlobalFilterChange(true);
    });
    first.unmount();

    const second = renderHook(() => usePersistentTableState("table"));
    expect(second.result.current.state).toEqual({
      columnFilters: [{ id: "status", value: "Queued" }],
      globalFilter: "sample",
      sorting: [{ id: "name", desc: true }],
      columnVisibility: { density: false },
      columnSizing: { name: 200 },
      // Page size is kept, but the page number goes back to the first page
      pagination: { pageIndex: 0, pageSize: 25 },
      expanded: { "task-1": true },
      showColumnFilters: true,
      showGlobalFilter: true,
    });
  });

  it("changes page while mounted", () => {
    const { result } = renderHook(() => usePersistentTableState("table"));
    act(() =>
      result.current.handlers.onPaginationChange((old) => ({
        ...old,
        pageIndex: 3,
      })),
    );
    expect(result.current.state.pagination).toEqual({
      pageIndex: 3,
      pageSize: 10,
    });
  });

  it("starts on the first page when reused for another key", () => {
    const { result, rerender } = renderHook(
      ({ tableKey }) => usePersistentTableState(tableKey),
      { initialProps: { tableKey: "a" } },
    );
    act(() =>
      result.current.handlers.onPaginationChange({
        pageIndex: 3,
        pageSize: 10,
      }),
    );
    rerender({ tableKey: "b" });
    expect(result.current.state.pagination.pageIndex).toBe(0);
  });

  it("exposes column visibility for sharing with other hooks", () => {
    const { result } = renderHook(() => usePersistentTableState("table"));
    act(() => result.current.setColumnVisibility({ name: false }));
    expect(result.current.columnVisibility).toEqual({ name: false });
    expect(result.current.state.columnVisibility).toEqual({ name: false });
  });

  it("uses the given defaults until changed", () => {
    const defaults = { columnVisibility: { notes: false }, pageSize: 25 };
    const { result } = renderHook(() =>
      usePersistentTableState("table", defaults),
    );
    expect(result.current.state.columnVisibility).toEqual({ notes: false });
    expect(result.current.state.pagination).toEqual({
      pageIndex: 0,
      pageSize: 25,
    });

    act(() => result.current.handlers.onColumnVisibilityChange({}));
    expect(result.current.state.columnVisibility).toEqual({});
  });

  it("leaves column order to MRT until the user changes it, then keeps it", () => {
    const first = renderHook(() => usePersistentTableState("table"));
    expect(first.result.current.state).not.toHaveProperty("columnOrder");

    act(() => first.result.current.handlers.onColumnOrderChange(["b", "a"]));
    expect(first.result.current.state.columnOrder).toEqual(["b", "a"]);
    first.unmount();

    const second = renderHook(() => usePersistentTableState("table"));
    expect(second.result.current.state.columnOrder).toEqual(["b", "a"]);
    act(() =>
      second.result.current.handlers.onColumnOrderChange((old) =>
        [...old].reverse(),
      ),
    );
    expect(second.result.current.state.columnOrder).toEqual(["a", "b"]);
  });

  it("keeps state for different keys separate", () => {
    const a = renderHook(() => usePersistentTableState("a"));
    act(() =>
      a.result.current.handlers.onSortingChange([{ id: "x", desc: false }]),
    );

    const b = renderHook(() => usePersistentTableState("b"));
    expect(b.result.current.state.sorting).toEqual([]);
  });
});
