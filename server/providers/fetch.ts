/** fetch with a timeout and a generic client name. */
export async function get(url: string): Promise<Response> {
  return fetch(url, { signal: AbortSignal.timeout(8000), headers: { "user-agent": "icon-lookup" } });
}
