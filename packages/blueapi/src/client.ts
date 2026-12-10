import { createAxiosWithLoginRedirect, type LoginFn } from "@atlas/auth/axios";
import { type AxiosInstance } from "axios";

export function createApiClient(
  baseURL: string,
  login: LoginFn,
): AxiosInstance {
  return createAxiosWithLoginRedirect(login, { baseURL });
}
