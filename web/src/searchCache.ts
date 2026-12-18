import type { SearchResponse } from "../../server/providers/types";

const MAX_ENTRIES = 50;
const entries = new Map<string, SearchResponse>();

export function recall(query: string): SearchResponse | undefined {
  return entries.get(query);
}

/** Keeps recent complete responses. Ones with warnings are skipped so Retry asks the server again. */
export function remember(query: string, data: SearchResponse): void {
  if (data.warnings.length > 0) return;
  entries.delete(query);
  entries.set(query, data);
  if (entries.size > MAX_ENTRIES) entries.delete(entries.keys().next().value as string);
}

/** For the dev-only iconCaches() console helper. */
export function searchCacheStats(): string {
  return `search: ${entries.size}/${MAX_ENTRIES} queries`;
}
