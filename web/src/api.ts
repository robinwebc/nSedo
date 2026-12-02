const TOKEN = "nsedo.token";
const SAVED_SERVER = "nsedo.api";

/** Used when a production build has no VITE_API_URL. Vite dev never uses this. */
export const PRODUCTION_API = "https://nsedo-chat.onrender.com";

export class ApiError extends Error {
  constructor(
    message: string,
    public code = "error",
    public status = 400,
  ) {
    super(message);
  }
}

/**
 * Production web and Capacitor builds ignore any saved server address
 * (including an old localhost value) and use VITE_API_URL or the live API.
 * `vite dev` uses VITE_API_URL, or http://localhost:4000 when that is unset.
 */
function forgetSavedServer() {
  try {
    localStorage.removeItem(SAVED_SERVER);
  } catch {
    /* Storage can be unavailable in a private webview. */
  }
}

if (!import.meta.env.DEV) forgetSavedServer();

export function apiBase() {
  const fromEnv = (import.meta.env.VITE_API_URL ?? "").trim().replace(/\/$/, "");
  if (import.meta.env.DEV) return fromEnv || "http://localhost:4000";
  forgetSavedServer();
  return fromEnv || PRODUCTION_API;
}

export function token() {
  return localStorage.getItem(TOKEN);
}

export function setToken(value: string | null) {
  if (value) localStorage.setItem(TOKEN, value);
  else localStorage.removeItem(TOKEN);
}

export async function api<T>(path: string, init: RequestInit = {}): Promise<T> {
  const headers = new Headers(init.headers);
  const auth = token();
  if (auth) headers.set("authorization", `Bearer ${auth}`);
  if (init.body && !(init.body instanceof FormData) && !headers.has("content-type")) {
    headers.set("content-type", "application/json");
  }
  const response = await fetch(`${apiBase()}${path}`, { ...init, headers });
  const data = (await response.json().catch(() => ({}))) as { error?: string; code?: string };
  if (response.status === 401 && !path.startsWith("/api/auth/")) {
    setToken(null);
    location.reload();
  }
  if (!response.ok) throw new ApiError(data.error || "Request failed", data.code || "error", response.status);
  return data as T;
}
