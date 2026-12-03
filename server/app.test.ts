import { describe, expect, it } from "vitest";
import { createApp } from "./app.js";
import type { Provider, SearchResponse } from "./providers/types.js";

const bytes = new TextEncoder().encode('<svg viewBox="0 0 1 1"/>\n');
const working: Provider = {
  id: "thesvg",
  search: async () => [
    { id: "thesvg:redis", provider: "thesvg", title: "Redis", license: "test", svgUrl: "/api/icon/thesvg/redis.svg" },
  ],
  getSvg: async (slug) => (slug === "redis" ? bytes : null),
};
const broken: Provider = {
  id: "iconify",
  search: async () => Promise.reject(new Error("down")),
  getSvg: async () => Promise.reject(new Error("down")),
};
const app = createApp([working, broken]);

describe("routes", () => {
  it("returns partial results with a warning when a provider fails", async () => {
    const body = (await (await app.request("/api/search?q=redis")).json()) as SearchResponse;
    expect(body.results[0]?.id).toBe("thesvg:redis");
    expect(body.warnings).toHaveLength(1);
  });
  it("does not wait for a provider that is too slow", async () => {
    const stuck: Provider = { ...broken, search: () => new Promise<never>(() => {}) };
    const response = await createApp([working, stuck], { searchDeadlineMs: 5 }).request("/api/search?q=redis");
    const body = (await response.json()) as SearchResponse;
    expect(body.results[0]?.id).toBe("thesvg:redis");
    expect(body.warnings).toHaveLength(1);
  });
  it("passes SVG bytes through unchanged", async () => {
    const response = await app.request("/api/icon/thesvg/redis.svg");
    expect(response.headers.get("content-type")).toBe("image/svg+xml");
    expect(new Uint8Array(await response.arrayBuffer())).toEqual(bytes);
  });
  it("answers 404 for unknown icons and 502 for upstream failure", async () => {
    expect((await app.request("/api/icon/thesvg/nope.svg")).status).toBe(404);
    expect((await app.request("/api/icon/iconify/logos:x.svg")).status).toBe(502);
  });
});
