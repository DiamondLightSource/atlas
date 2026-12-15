import { useAuth } from "@atlas/auth";
import { Button, Stack, SvgIcon, Typography } from "@mui/material";
import { LogIn } from "lucide-react";
import type { ReactNode } from "react";
import { Navigate } from "react-router-dom";

export interface AuthGuardProps {
  element: ReactNode;
  /** If logged out: redirect to "/" (default) or show a login button */
  redirect?: boolean;
}

export const AuthGuard = ({ element, redirect = true }: AuthGuardProps) => {
  const { isLoading, isAuthenticated, login } = useAuth();
  if (isLoading) return null;
  if (isAuthenticated) return element;
  if (redirect) return <Navigate to={"/"} replace />;
  return (
    <Stack spacing={2} sx={{ p: 3, alignItems: "flex-start" }}>
      <Typography>You must log in to view this page.</Typography>
      <Button
        variant="contained"
        // TODO: use SciReactUI LoginIcon once released (> 0.8.0)
        startIcon={
          <SvgIcon
            component={LogIn}
            inheritViewBox
            sx={{ fill: "none", stroke: "currentColor" }}
          />
        }
        onClick={() => login()}
      >
        Login
      </Button>
    </Stack>
  );
};
