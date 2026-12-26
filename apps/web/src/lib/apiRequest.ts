import type { ApiErrorBody } from "@creatorapp/shared";
import { ROUTES } from "@/lib/routes";

type ApiRequestOptions = {
  method?: "GET" | "POST" | "PATCH" | "PUT" | "DELETE";
  json?: unknown;
  formData?: FormData;
  query?: Record<string, string>;
  signal?: AbortSignal;
};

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
    }

    // The session has expired. A full page load also clears this account's data from memory.
    if (code === "UNAUTHENTICATED") window.location.replace(ROUTES.home);

    throw new Error(code);
  }

  if (response.status === 204) return undefined as T;
  return (await response.json()) as T;
}
