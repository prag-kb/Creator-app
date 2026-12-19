import type { ApiErrorBody } from "@purplemerit/shared";

type ApiRequestOptions = {
  method?: "GET" | "POST" | "PATCH" | "PUT";
  json?: unknown;
  formData?: FormData;
  query?: Record<string, string>;
  /** Aborting it makes the call reject with an `AbortError` (see `useFetch`, which ignores those). */
  signal?: AbortSignal;
};

/**
 * Calls the API through the same-origin `/api/*` rewrite (so the session cookie is first-party).
 * A non-2xx response throws `Error(code)` with the API's error code, or `"INTERNAL"` when the
 * body isn't the expected JSON. A 204 returns `undefined`.
 */
export async function apiRequest<T>(path: string, options: ApiRequestOptions = {}): Promise<T> {
  const { method = "GET", json, formData, query, signal } = options;
  const search = query ? `?${new URLSearchParams(query).toString()}` : "";

  const response = await fetch(`${path}${search}`, {
    method,
    credentials: "same-origin",
    signal,
    headers: json === undefined ? undefined : { "Content-Type": "application/json" },
    body: formData ?? (json === undefined ? undefined : JSON.stringify(json)),
  });

  if (!response.ok) {
    let code = "INTERNAL";
    try {
      const body = (await response.json()) as Partial<ApiErrorBody>;
      if (typeof body.error?.code === "string") code = body.error.code;
    } catch {
      // Not JSON: keep INTERNAL.
    }
    throw new Error(code);
  }

  if (response.status === 204) return undefined as T;
  return (await response.json()) as T;
}
