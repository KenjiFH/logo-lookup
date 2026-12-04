import { memoize } from "./cache.js";
import { get } from "./fetch.js";
import { assertSvg } from "./svg.js";
import type { Icon, Provider } from "./types.js";

const BASE = "https://api.iconify.design";
// Only sets thesvg does not already cover. Value is each set's license.
const SETS: Record<string, string> = { logos: "CC0-1.0", devicon: "MIT" };
const SLUG = /^(logos|devicon):[a-z0-9]+(-[a-z0-9]+)*$/;

/** Build an Icon from "<prefix>:<name>" without a network call. */
export function iconifyIcon(slug: string): Icon | null {
  if (!SLUG.test(slug)) return null;
  const [prefix = "", name = ""] = slug.split(":");
  return {
    id: `iconify:${slug}`,
    provider: "iconify",
    title: name.split("-").join(" "),
    license: SETS[prefix] ?? "unknown",
    svgUrl: `/api/icon/iconify/${slug}.svg`,
  };
}

const searchUpstream = memoize(async (query: string) => {
  const params = new URLSearchParams({ query, limit: "32", prefixes: Object.keys(SETS).join(",") });
  const response = await get(`${BASE}/search?${params}`);
  if (!response.ok) throw new Error(`Iconify returned ${response.status}`);
  const body = (await response.json()) as { icons: string[] };
  return body.icons.flatMap((slug) => iconifyIcon(slug) ?? []);
});

const loadSvg = memoize(async (slug: string) => {
  const [prefix, name] = slug.split(":");
  // height=none stops Iconify adding em-based width/height. Its markup is still Iconify's processed copy.
  const response = await get(`${BASE}/${prefix}/${name}.svg?height=none`);
  if (response.status === 404) return null;
  if (!response.ok) throw new Error(`Iconify returned ${response.status}`);
  return assertSvg(new Uint8Array(await response.arrayBuffer()));
});

export const iconify: Provider = {
  id: "iconify",
  search: (query) => searchUpstream(query),
  getSvg: async (slug) => (SLUG.test(slug) ? loadSvg(slug) : null),
};
