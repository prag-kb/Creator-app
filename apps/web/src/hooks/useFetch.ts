"use client";

import { useCallback, useEffect, useRef, useState } from "react";

export type FetchStatus = "idle" | "loading" | "success" | "error";

/** What `execute` resolves with, so callers can branch without try/catch. */
export type FetchResult<TData> = { ok: true; data: TData } | { ok: false; error: Error };

export type UseFetchResult<TData, TArgs extends unknown[]> = {
  data: TData | null;
  error: Error | null;
  loading: boolean;
  status: FetchStatus;
  /** Calls fetcherFn with these arguments and tracks loading / data / error. */
  execute: (...args: TArgs) => Promise<FetchResult<TData>>;
  /** Back to idle; any call still in flight is ignored when it finishes. */
  reset: () => void;
};

type FetchState<TData> = {
  data: TData | null;
  error: Error | null;
  status: FetchStatus;
};

const IDLE = { data: null, error: null, status: "idle" } as const;

function toError(cause: unknown): Error {
  return cause instanceof Error ? cause : new Error(String(cause));
}

/**
 * Runs any API call on demand and tracks its state.
 *
 *   const lookup = useFetch(lookupAccount);
 *   const result = await lookup.execute(email);
 *   if (result.ok) goToNextStep(result.data);
 *   // lookup.loading, lookup.error, lookup.data are ready for the UI
 *
 * Pass a stable function (an import from an api/ file, not an inline arrow), because
 * `execute` changes whenever fetcherFn does. If a newer call starts before an older one
 * finishes, the older result is dropped so the UI never shows stale data. A call cancelled through an
 * AbortSignal resolves `{ ok: false }` but leaves no error state.
 */
export function useFetch<TData, TArgs extends unknown[]>(
  fetcherFn: (...args: TArgs) => Promise<TData>,
): UseFetchResult<TData, TArgs> {
  const [state, setState] = useState<FetchState<TData>>(IDLE);
  const latestCallId = useRef(0);
  const isMounted = useRef(false);

  useEffect(() => {
    isMounted.current = true;
    return () => {
      isMounted.current = false;
    };
  }, []);

  const execute = useCallback(
    async (...args: TArgs): Promise<FetchResult<TData>> => {
      const callId = ++latestCallId.current;
      setState((previous) => ({ data: previous.data, error: null, status: "loading" }));

      const isCurrent = () => isMounted.current && callId === latestCallId.current;

      try {
        const data = await fetcherFn(...args);
        if (isCurrent()) setState({ data, error: null, status: "success" });
        return { ok: true, data };
      } catch (cause) {
        const error = toError(cause);
        // A call the caller cancelled (AbortSignal) is not a failure: no error state.
        if (error.name === "AbortError") {
          if (isCurrent()) setState(IDLE);
          return { ok: false, error };
        }
        if (isCurrent()) setState({ data: null, error, status: "error" });
        return { ok: false, error };
      }
    },
    [fetcherFn],
  );

  const reset = useCallback(() => {
    latestCallId.current++;
    setState(IDLE);
  }, []);

  return {
    data: state.data,
    error: state.error,
    status: state.status,
    loading: state.status === "loading",
    execute,
    reset,
  };
}
