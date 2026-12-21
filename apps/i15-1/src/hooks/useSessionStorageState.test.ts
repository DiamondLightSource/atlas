import { act, renderHook } from "@atlas/vitest-conf";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useSessionStorageState } from "./useSessionStorageState";

describe("useSessionStorageState", () => {
  beforeEach(() => sessionStorage.clear());
  afterEach(() => vi.restoreAllMocks());

  it("uses the default when nothing is stored", () => {
    const { result } = renderHook(() => useSessionStorageState("key", 1));
    expect(result.current[0]).toBe(1);
  });

  it("loads a stored value", () => {
    sessionStorage.setItem("key", JSON.stringify({ a: 2 }));
    const { result } = renderHook(() =>
      useSessionStorageState("key", { a: 1 }),
    );
    expect(result.current[0]).toEqual({ a: 2 });
  });

  it("stores the value when set", () => {
    const { result } = renderHook(() => useSessionStorageState("key", 1));
    act(() => result.current[1](5));
    expect(result.current[0]).toBe(5);
    expect(sessionStorage.getItem("key")).toBe("5");
  });

  it("supports updater functions", () => {
    const { result } = renderHook(() => useSessionStorageState("key", 1));
    act(() => {
      result.current[1]((n) => n + 1);
      result.current[1]((n) => n * 10);
    });
    expect(result.current[0]).toBe(20);
    expect(sessionStorage.getItem("key")).toBe("20");
  });

  it("keeps the value after unmounting and mounting again", () => {
    const first = renderHook(() => useSessionStorageState("key", "a"));
    act(() => first.result.current[1]("b"));
    first.unmount();

    const second = renderHook(() => useSessionStorageState("key", "a"));
    expect(second.result.current[0]).toBe("b");
  });

  it("removes the stored value when set to undefined", () => {
    const { result } = renderHook(() =>
      useSessionStorageState<string | undefined>("key", undefined),
    );
    act(() => result.current[1]("x"));
    expect(sessionStorage.getItem("key")).toBe('"x"');
    act(() => result.current[1](undefined));
    expect(sessionStorage.getItem("key")).toBeNull();
  });

  it("loads the new key's value when the key changes, without overwriting either", () => {
    sessionStorage.setItem("a", JSON.stringify("stored a"));
    sessionStorage.setItem("b", JSON.stringify("stored b"));
    const { result, rerender } = renderHook(
      ({ storageKey }) => useSessionStorageState(storageKey, "default"),
      { initialProps: { storageKey: "a" } },
    );
    expect(result.current[0]).toBe("stored a");

    rerender({ storageKey: "b" });
    expect(result.current[0]).toBe("stored b");
    act(() => result.current[1]("new b"));

    rerender({ storageKey: "a" });
    expect(result.current[0]).toBe("stored a");
    expect(sessionStorage.getItem("a")).toBe('"stored a"');
    expect(sessionStorage.getItem("b")).toBe('"new b"');
  });

  it("uses the default if the stored value is not valid JSON", () => {
    sessionStorage.setItem("key", "{not json");
    const { result } = renderHook(() => useSessionStorageState("key", 1));
    expect(result.current[0]).toBe(1);
  });

  it("still works as state when session storage is unavailable", () => {
    vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
      throw new Error("denied");
    });
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new Error("denied");
    });
    const { result } = renderHook(() => useSessionStorageState("key", 1));
    expect(result.current[0]).toBe(1);
    act(() => result.current[1](2));
    expect(result.current[0]).toBe(2);
  });
});
