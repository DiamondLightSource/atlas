import { useMemo } from "react";
import { useAuth } from "./AuthContext";
import { createFetchLoginRedirect } from "./loginRedirect";

/** Same as createFetchWithLoginRedirect, wired to the current AuthContext */
export function useFetchWithLoginRedirect() {
  const { login } = useAuth();
  return useMemo(() => createFetchLoginRedirect(login), [login]);
}
