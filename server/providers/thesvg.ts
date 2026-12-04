import { memoize } from "./cache.js";
import { get } from "./fetch.js";
import type { Cloud, Icon, Provider } from "./types.js";

// Pinned so slugs and bytes do not shift. See AGENTS.md for the license caveat.
const ref = process.env.THESVG_REF ?? "2edbd11e7706d7c4b0b5cc0f9fd638a1830f76e4";
export const BASE = `https://cdn.jsdelivr.net/gh/glincker/thesvg@${ref}`;
// jsDelivr answers 403 ("package size exceeded") for some uncached files of this large repo.
export const FALLBACK = `https://raw.githubusercontent.com/glincker/thesvg/${ref}`;

async function download(path: string): Promise<Response> {
  const primary = await get(`${BASE}${path}`).catch(() => null);
  if (primary && (primary.ok || primary.status === 404)) return primary;
  return get(`${FALLBACK}${path}`);
}

interface IndexEntry {
  slug: string;
  title: string;
  aliases?: string[];
  license: string;
  collection?: string;
  variants: Record<string, string>;
}

const CLOUDS: readonly string[] = ["aws", "azure", "gcp"] satisfies Cloud[];
// Never wanted in an architecture diagram, and they crowd out real matches ("mongo" -> Mongolia).
const EXCLUDED: readonly string[] = ["flags", "auth-badges"];
const paths = new Map<string, string>();

const loadIndex = memoize(async () => {
  const response = await download("/src/data/icons.json");
  if (!response.ok) throw new Error(`thesvg index returned ${response.status}`);
  const entries = (await response.json()) as IndexEntry[];
  return entries.flatMap((entry): Icon[] => {
    const path = entry.variants.default;
    if (!path || EXCLUDED.includes(entry.collection ?? "")) return [];
    paths.set(entry.slug, path);
    const cloud = CLOUDS.includes(entry.collection ?? "") ? (entry.collection as Cloud) : undefined;
    return [
      {
        id: `thesvg:${entry.slug}`,
        provider: "thesvg",
        title: entry.title,
        cloud,
        license: entry.license,
        svgUrl: `/api/icon/thesvg/${entry.slug}.svg`,
        keywords: entry.aliases,
      },
    ];
  });
});

const loadSvg = memoize(async (path: string) => {
  const response = await download(`/public${path}`);
  if (response.status === 404) return null;
  if (!response.ok) throw new Error(`thesvg returned ${response.status}`);
  return new Uint8Array(await response.arrayBuffer());
});

export const thesvg: Provider = {
  id: "thesvg",
  // No search API upstream: return the whole index and let search.ts rank it.
  search: () => loadIndex("index"),
  async getSvg(slug) {
    await loadIndex("index");
    const path = paths.get(slug);
    return path ? loadSvg(path) : null;
  },
};
