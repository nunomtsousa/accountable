/** The one place that talks to the API. A sign-in token will be added here later. */

export const UNREACHABLE_MESSAGE =
  "Can't reach the Accountable server. Check that it is still running, then try again.";

export class ApiError extends Error {
  readonly status: number;
  /** Field name to message, from FastAPI's 422 error list. */
  readonly fieldErrors: Record<string, string>;

  constructor(message: string, status: number, fieldErrors: Record<string, string> = {}) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.fieldErrors = fieldErrors;
  }

  get isUnreachable(): boolean {
    return this.status === 0;
  }
}

type Query = Record<string, string | number | boolean | undefined | null>;

interface ValidationItem {
  loc?: (string | number)[];
  msg?: string;
}

function describeFailure(status: number, body: unknown): { message: string; fieldErrors: Record<string, string> } {
  const detail = (body as { detail?: unknown } | null)?.detail;
  if (typeof detail === "string") return { message: detail, fieldErrors: {} };
  if (Array.isArray(detail)) {
    const fieldErrors: Record<string, string> = {};
    for (const item of detail as ValidationItem[]) {
      const field = item.loc?.filter((part) => part !== "body").join(".");
      if (field && item.msg && !(field in fieldErrors)) fieldErrors[field] = item.msg;
    }
    const first = (detail as ValidationItem[])[0]?.msg;
    return { message: first ?? "Some of the details are not valid.", fieldErrors };
  }
  if (status === 404) return { message: "That record no longer exists.", fieldErrors: {} };
  return { message: `The server could not complete the request (error ${status}).`, fieldErrors: {} };
}

export async function request<T>(method: string, path: string, body?: unknown, query?: Query): Promise<T> {
  let url = `/api${path}`;
  if (query) {
    const params = new URLSearchParams();
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== null) params.set(key, String(value));
    }
    const text = params.toString();
    if (text) url += `?${text}`;
  }

  let response: Response;
  try {
    response = await fetch(url, {
      method,
      headers: body === undefined ? undefined : { "Content-Type": "application/json" },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    throw new ApiError(UNREACHABLE_MESSAGE, 0);
  }

  if (response.status === 204) return undefined as T;

  let payload: unknown = null;
  try {
    payload = await response.json();
  } catch {
    // A proxy error or an empty body: the status tells the story.
  }

  if (!response.ok) {
    // The dev server's proxy answers 5xx with an empty body when the API is down.
    if (response.status >= 502 && payload === null) throw new ApiError(UNREACHABLE_MESSAGE, 0);
    const { message, fieldErrors } = describeFailure(response.status, payload);
    throw new ApiError(message, response.status, fieldErrors);
  }
  return payload as T;
}

export const api = {
  get: <T>(path: string, query?: Query) => request<T>("GET", path, undefined, query),
  post: <T>(path: string, body?: unknown) => request<T>("POST", path, body ?? {}),
  patch: <T>(path: string, body: unknown) => request<T>("PATCH", path, body),
  delete: <T>(path: string) => request<T>("DELETE", path),
};
