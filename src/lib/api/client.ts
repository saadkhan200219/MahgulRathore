import axios from "axios";
import { useAuthStore } from "@/store/authStore";

export const apiClient = axios.create({
  baseURL: "/api",
  withCredentials: true,
});

apiClient.interceptors.request.use((config) => {
  const token = useAuthStore.getState().accessToken;
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

// Internal codes some routes still return verbatim (e.g. "FORBIDDEN") — never
// show these to a user; translate by status instead.
const RAW_INTERNAL_CODES = new Set(["UNAUTHORIZED", "FORBIDDEN"]);

function friendlyStatusMessage(status: number): string {
  switch (status) {
    case 400:
      return "That request wasn't valid. Please check the form and try again.";
    case 401:
      return "Your session has expired. Please log in again.";
    case 403:
      return "You don't have permission to do that.";
    case 404:
      return "That couldn't be found.";
    case 409:
      return "That already exists or conflicts with something else.";
    case 413:
      return "That file is too large.";
    case 417:
      return "The server rejected that request — please try again, or with a smaller file.";
    case 429:
      return "Too many requests. Please wait a moment and try again.";
    default:
      return status >= 500
        ? "Something went wrong on our end. Please try again."
        : `Something went wrong (error ${status}). Please try again.`;
  }
}

// Every error response the app shows to a user goes through here first, so a
// route that returns a raw code, a Zod issues array, or nothing at all still
// ends up as one readable sentence instead of "403" or "[object Object]".
apiClient.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response) {
      const status: number = error.response.status;
      const raw = error.response.data?.error;
      let friendly: string | undefined;

      if (typeof raw === "string" && raw.length > 0 && !RAW_INTERNAL_CODES.has(raw)) {
        friendly = raw;
      } else if (Array.isArray(raw)) {
        friendly = raw
          .map((issue: { message?: string }) => issue?.message)
          .filter(Boolean)
          .join(", ");
      }

      error.response.data = {
        ...error.response.data,
        error: friendly || friendlyStatusMessage(status),
      };
    } else if (error.request) {
      error.response = { data: { error: "Could not reach the server. Please check your connection and try again." } };
    }
    return Promise.reject(error);
  }
);
