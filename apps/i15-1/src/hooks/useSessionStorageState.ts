import {
  useCallback,
  useEffect,
  useState,
  type Dispatch,
  type SetStateAction,
} from "react";

function load<T>(key: string, defaultValue: T): T {
  try {
    const stored = sessionStorage.getItem(key);
    return stored === null ? defaultValue : (JSON.parse(stored) as T);
  } catch {
    return defaultValue;
  }
}

function save<T>(key: string, value: T) {
  try {
    if (value === undefined) sessionStorage.removeItem(key);
    else sessionStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Storage unavailable or full; state still works for this render tree
  }
}

/**
 * Like `useState`, but kept in session storage under `key` so it survives the
 * component unmounting (e.g. navigating to another view and back).
 *
 * If `key` changes while mounted, the state for the new key is loaded.
 */
export function useSessionStorageState<T>(
  key: string,
  defaultValue: T,
): [T, Dispatch<SetStateAction<T>>] {
  const [state, setState] = useState(() => ({
    key,
    value: load(key, defaultValue),
  }));

  // The same component instance can be reused with a different key, e.g. when
  // switching between routes that render the same component
  let current = state;
  if (state.key !== key) {
    current = { key, value: load(key, defaultValue) };
    setState(current);
  }

  useEffect(() => {
    save(current.key, current.value);
  }, [current.key, current.value]);

  const setValue = useCallback<Dispatch<SetStateAction<T>>>(
    (action) =>
      setState((prev) => ({
        key: prev.key,
        value:
          typeof action === "function"
            ? (action as (prev: T) => T)(prev.value)
            : action,
      })),
    [],
  );

  return [current.value, setValue];
}
