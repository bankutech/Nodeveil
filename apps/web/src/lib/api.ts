import type { ApiProblem } from "./types";

declare const __NODEVEIL_DEMO_ONLY__: boolean;

export const IS_DEMO_ONLY =
  typeof __NODEVEIL_DEMO_ONLY__ !== "undefined" ? __NODEVEIL_DEMO_ONLY__ : false;

function readCookie(name: string): string | null {
  if (typeof document === "undefined") return null;
  const parts = document.cookie.split(";").map((s) => s.trim());
  for (const part of parts) {
    if (part.startsWith(`${name}=`)) {
      return decodeURIComponent(part.slice(name.length + 1));
    }
  }
  return null;
}

export class ApiError extends Error {
  status: number;
  code: string;
  requestId?: string;

  constructor(status: number, problem: ApiProblem) {
    super(problem.message);
    this.status = status;
    this.code = problem.code;
    this.requestId = problem.requestId;
  }
}

export async function apiFetch<T>(
  path: string,
  options: RequestInit = {},
): Promise<T> {
  if (IS_DEMO_ONLY) {
    throw new ApiError(503, {
      code: "demo_mode_offline",
      message: "Local API is disabled in the public static demo build.",
    });
  }
  const method = (options.method || "GET").toUpperCase();
  const headers = new Headers(options.headers || {});
  if (method !== "GET" && method !== "HEAD") {
    const csrf = readCookie("nodeveil_csrf");
    if (csrf) headers.set("x-nodeveil-csrf", csrf);
  }
  if (!(options.body instanceof FormData) && options.body && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }
  const res = await fetch(`/api/v1${path}`, {
    ...options,
    headers,
    credentials: "same-origin",
  });
  if (!res.ok) {
    let problem: ApiProblem = { code: "request_failed", message: `Request failed (${res.status})` };
    try {
      const json = (await res.json()) as Partial<ApiProblem>;
      if (json && json.message) {
        problem = { code: json.code || "request_failed", message: json.message, requestId: json.requestId };
      }
    } catch {
      // keep safe default message
    }
    throw new ApiError(res.status, problem);
  }
  return (await res.json()) as T;
}
