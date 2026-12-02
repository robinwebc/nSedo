const TOKEN = "nsedo.token";
const API = "nsedo.api";

export class ApiError extends Error {
  constructor(
    message: string,
    public code = "error",
    public status = 400,
  ) {
    super(message);
  }
}

export function apiBase() {
  const override = localStorage.getItem(API)?.trim();
  if (override) return override.replace(/\/$/, "");
  const built = import.meta.env.VITE_API_URL?.trim();
  if (built) return built.replace(/\/$/, "");
  if (location.hostname === "localhost" || location.hostname === "127.0.0.1") return "http://localhost:4000";
  return "";
}

export function setApiBase(url: string) {
  const clean = url.trim().replace(/\/$/, "");
  if (clean) localStorage.setItem(API, clean);
  else localStorage.removeItem(API);
}

export function token() {
  return localStorage.getItem(TOKEN);
}

export function setToken(value: string | null) {
  if (value) localStorage.setItem(TOKEN, value);
  else localStorage.removeItem(TOKEN);
}

export async function api<T>(path: string, init: RequestInit = {}): Promise<T> {
  const base = apiBase();
  if (!base) throw new ApiError("Set the server address in Settings.", "no_server", 0);
  const headers = new Headers(init.headers);
  const auth = token();
  if (auth) headers.set("authorization", `Bearer ${auth}`);
  if (init.body && !(init.body instanceof FormData) && !headers.has("content-type")) {
    headers.set("content-type", "application/json");
  }
  const response = await fetch(`${base}${path}`, { ...init, headers });
  const data = (await response.json().catch(() => ({}))) as { error?: string; code?: string };
  if (response.status === 401 && !path.startsWith("/api/auth/")) {
    setToken(null);
    location.reload();
  }
  if (!response.ok) throw new ApiError(data.error || "Request failed", data.code || "error", response.status);
  return data as T;
}
