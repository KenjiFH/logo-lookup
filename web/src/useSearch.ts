import { useEffect, useState } from "react";
import type { SearchResponse } from "../../server/providers/types";
import { recall, remember } from "./searchCache";

const DEBOUNCE_MS = 150;

export interface SearchState {
  /** The input value (trimmed) that produced data or error. */
  query: string;
  data?: SearchResponse;
  error?: string;
}

export async function fetchSearch(query: string, signal?: AbortSignal): Promise<SearchResponse> {
  const response = await fetch(`/api/search?q=${encodeURIComponent(query)}`, { signal });
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  const data = (await response.json()) as SearchResponse;
  remember(query, data);
  return data;
}

/** Debounced search; recent queries are answered at once. A newer query aborts the older request. */
export function useSearch(query: string, attempt: number): SearchState {
  const [state, setState] = useState<SearchState>({ query: "" });

  useEffect(() => {
    if (!query) {
      setState({ query: "" });
      return;
    }
    const known = recall(query);
    if (known) {
      setState({ query, data: known });
      return;
    }
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const data = await fetchSearch(query, controller.signal);
        if (!controller.signal.aborted) setState({ query, data });
      } catch (error) {
        if (controller.signal.aborted) return;
        const reason = error instanceof Error ? error.message : "unknown error";
        setState({ query, error: `Search failed (${reason}). Is the server running?` });
      }
    }, DEBOUNCE_MS);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [query, attempt]);

  // Answer a remembered query in the same render, so old results never show as stale.
  const known = recall(query);
  return known ? { query, data: known } : state;
}
