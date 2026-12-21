import { useEffect } from "react";
import { Navigate, Outlet, useLocation, useNavigate } from "react-router-dom";
import { Box, Tabs, Tab, Paper } from "@mui/material";
import type { Theme } from "@mui/material/styles";
import { topBarHeight } from "./layoutConstants";

// Saves the tab selected in a section for the browser session, so
// returning to the section from the navigation menu re-opens that tab.

export function savedTabStorageKey(sectionPath: string) {
  return `atlas:saved-tab:${sectionPath}`;
}

export function loadSavedTab(storageKey: string): string | null {
  try {
    return sessionStorage.getItem(storageKey);
  } catch {
    return null;
  }
}

export function saveTab(storageKey: string, tabPath: string) {
  try {
    sessionStorage.setItem(storageKey, tabPath);
  } catch {
    // Storage unavailable (e.g. private mode); fall back to default behaviour
  }
}

export interface TabDescription {
  label: string;
  path: string;
}

export interface TabbedPanelProps {
  tabs: TabDescription[];
  basePath: string;
  /** If given, the selected tab is remembered in session storage under this key */
  storageKey?: string;
}

/** An outlet for tabbed pages */
export function TabbedPanel({ tabs, basePath, storageKey }: TabbedPanelProps) {
  const location = useLocation();
  const navigate = useNavigate();

  const currentTab =
    tabs.find((tab) => location.pathname.startsWith(`${basePath}/${tab.path}`))
      ?.path ?? false;

  useEffect(() => {
    if (storageKey && currentTab) saveTab(storageKey, currentTab);
  }, [storageKey, currentTab]);

  const handleChange = (_: React.SyntheticEvent, value: string) => {
    navigate(`${basePath}/${value}`);
  };

  return (
    <Box
      sx={{
        display: "flex",
        flexDirection: "column",
        flex: 1,
        minHeight: 0,
        width: "100%",
      }}
    >
      <Paper
        square
        elevation={0}
        sx={{
          flexShrink: 0,
          borderBottom: 1,
          borderColor: "divider",
        }}
      >
        <Tabs value={currentTab} onChange={handleChange} variant="standard">
          {tabs.map((tab) => (
            <Tab
              key={tab.path}
              label={tab.label}
              value={tab.path}
              aria-label={tab.label}
            />
          ))}
        </Tabs>
      </Paper>

      <Box
        sx={{
          flex: 1,
          minHeight: 0,
          minWidth: 0,
          overflow: "auto",
          p: 3,
          display: "flex",
          flexDirection: "column",
        }}
      >
        <Outlet />
      </Box>
    </Box>
  );
}

export interface SavedTabRedirectProps {
  tabs: TabDescription[];
  storageKey: string;
}

/** Redirects to the saved tab, or the first tab */
export function SavedTabRedirect({ tabs, storageKey }: SavedTabRedirectProps) {
  const savedTab = loadSavedTab(storageKey);
  const target =
    tabs.find((tab) => tab.path === savedTab)?.path ?? tabs[0]?.path;
  return target ? <Navigate to={target} replace /> : null;
}
