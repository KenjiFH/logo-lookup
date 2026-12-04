import { memoize } from "./cache.js";
import { get } from "./fetch.js";
import { assertSvg } from "./svg.js";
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

const isText = (value: unknown): value is string => typeof value === "string" && value !== "";

/** Upstream data is untrusted: true only for entries we can use. */
function isEntry(value: unknown): value is IndexEntry {
  if (typeof value !== "object" || value === null) return false;
  const { slug, title, license, variants } = value as Record<string, unknown>;
  const path = (variants as Record<string, unknown> | null | undefined)?.default;
  return isText(slug) && isText(title) && typeof license === "string" && isText(path) && path.startsWith("/");
}

/** Keeps the valid entries; throws if there are none, so a bad index is not cached. */
function parseIndex(data: unknown): IndexEntry[] {
  if (!Array.isArray(data)) throw new Error("thesvg index is not a list");
  const valid = data.filter(isEntry);
  if (valid.length === 0) throw new Error("thesvg index has no valid entries");
  if (valid.length < data.length) console.warn(`thesvg index: skipped ${data.length - valid.length} invalid entries`);
  return valid.map((entry) => ({
    ...entry,
    aliases: Array.isArray(entry.aliases) && entry.aliases.every(isText) ? entry.aliases : undefined,
  }));
}

const loadIndex = memoize(async () => {
  const response = await download("/src/data/icons.json");
  if (!response.ok) throw new Error(`thesvg index returned ${response.status}`);
  const entries = parseIndex(await response.json());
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
  return assertSvg(new Uint8Array(await response.arrayBuffer()));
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
