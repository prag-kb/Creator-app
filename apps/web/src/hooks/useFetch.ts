"use client";

import { useCallback, useEffect, useRef, useState } from "react";

export type FetchStatus = "idle" | "loading" | "success" | "error";

export type FetchResult<TData> = { ok: true; data: TData } | { ok: false; error: Error };

export type UseFetchResult<TData, TArgs extends unknown[]> = {
  data: TData | null;
  error: Error | null;
  loading: boolean;
  status: FetchStatus;
  execute: (...args: TArgs) => Promise<FetchResult<TData>>;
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
