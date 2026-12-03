import axios from "axios";
import type { AxiosInstance, AxiosRequestConfig } from "axios";
import { guardLoginOnce, type LoginFn } from "./loginRedirect";

export type { LoginFn };

export function createAxiosWithLoginRedirect(
  login: LoginFn,
  config?: AxiosRequestConfig,
): AxiosInstance {
  const instance = axios.create(config);
  const triggerRedirect = guardLoginOnce(login);

  instance.interceptors.response.use(
    (response) => response,
    (error) => {
      if (error?.response?.status === 401) {
        const method = (
          (error.response?.config?.method as string) ?? "get"
        ).toUpperCase();
        const url = (error.config?.baseURL ?? "") + (error.config?.url ?? "");
        console.warn(
          `[@atlas/auth] 401 from ${method} ${url} - redirecting to login`,
        );
        triggerRedirect();
      }
      return Promise.reject(error);
    },
  );

  return instance;
}
