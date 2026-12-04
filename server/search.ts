import type { Cloud, Icon } from "./providers/types.js";

export interface AliasEntry {
  service: string;
  clouds: Cloud[];
  /** Exact icon ids, most likely first. */
  icons: string[];
}

export type AliasGroup = Cloud | "multi";
export type AliasFile = Record<AliasGroup, Record<string, AliasEntry>>;

export interface Ranked {
  results: Icon[];
  suggestions: string[];
  /** How many leading results are alias targets. */
  bestCount: number;
}

const MAX_RESULTS = 48;
/** With an alias hit, other matches need at least this tier. */
const BESIDE_ALIAS_TIER = 70;
/** From this tier a match is solid. Below it we keep everything and offer suggestions. */
const SOLID_TIER = 60;
const FILLER = new Set(["icon", "logo"]);
/** Tie order within a tier, after alias targets. */
const CLOUD_RANK: Record<Cloud, number> = { azure: 1, aws: 1, gcp: 2 };

export function normalize(text: string): string {
  return text.toLowerCase().replace(/[^a-z0-9+#]+/g, " ").trim();
}

export function flattenAliases(aliases: AliasFile): Map<string, AliasEntry> {
  return new Map(Object.values(aliases).flatMap((group) => Object.entries(group)));
}

/** Company words users type in front of a service name. */
const COMPANIES: Record<string, { name: string; cloud: Cloud }> = {
  msft: { name: "microsoft", cloud: "azure" },
  ms: { name: "microsoft", cloud: "azure" },
  microsoft: { name: "microsoft", cloud: "azure" },
  amzn: { name: "amazon", cloud: "aws" },
  amazon: { name: "amazon", cloud: "aws" },
  goog: { name: "google", cloud: "gcp" },
  google: { name: "google", cloud: "gcp" },
};

/** "msft fabric" -> name "microsoft fabric" and cloud form "azure fabric". Others are unchanged. */
export function expandCompany(query: string): { name: string; cloudForm?: string } {
  const [first = "", ...rest] = query.split(" ");
  const company = Object.hasOwn(COMPANIES, first) ? COMPANIES[first] : undefined;
  if (!company) return { name: query };
  return {
    name: [company.name, ...rest].join(" "),
    cloudForm: rest.length ? [company.cloud, ...rest].join(" ") : undefined,
  };
}

/** Drops words such as "icon" that say nothing about which icon is wanted. */
export function stripFiller(query: string): string {
  const normalized = normalize(query);
  return normalized.split(" ").filter((t) => !FILLER.has(t)).join(" ") || normalized;
}

/** Exact key first, then without filler words, then "<cloud or company> <key>" for that cloud. */
export function findAlias(query: string, aliases: AliasFile): { entry: AliasEntry; cloud?: Cloud } | undefined {
  const table = flattenAliases(aliases);
  const cleaned = stripFiller(query);
  const entry = table.get(normalize(query)) ?? table.get(cleaned);
  if (entry) return { entry };
  const [first = "", ...rest] = cleaned.split(" ");
  const cloud = Object.hasOwn(COMPANIES, first)
    ? COMPANIES[first]?.cloud
    : Object.hasOwn(CLOUD_RANK, first)
      ? (first as Cloud)
      : undefined;
  const scoped = cloud && table.get(rest.join(" "));
  return scoped && scoped.clouds.includes(cloud) ? { entry: scoped, cloud } : undefined;
}

/** Slug without provider, Iconify prefix, or cloud prefix. */
function baseName(icon: Icon): string {
  const slug = icon.id.slice(icon.id.lastIndexOf(":") + 1);
  return normalize(icon.cloud ? slug.replace(new RegExp(`^${icon.cloud}-`), "") : slug);
}

function isOneEditApart(a: string, b: string): boolean {
  if (Math.abs(a.length - b.length) > 1) return false;
  let i = 0;
  while (i < a.length && a[i] === b[i]) i++;
  if (a.length === b.length) {
    const swapped = a[i] === b[i + 1] && a[i + 1] === b[i] && a.slice(i + 2) === b.slice(i + 2);
    return swapped || a.slice(i + 1) === b.slice(i + 1);
  }
  return a.length > b.length ? a.slice(i + 1) === b.slice(i) : a.slice(i) === b.slice(i + 1);
}

/** tier says how well the name matches; points also orders icons within a tier. */
function score(query: string, icon: Icon): { tier: number; points: number } {
  const names = [baseName(icon), normalize(icon.title)];
  const keywords = (icon.keywords ?? []).map(normalize);
  const words = [...new Set([...names, ...keywords, icon.cloud ?? ""].join(" ").split(" ").filter(Boolean))];
  const tokens = query.split(" ");

  let points = 0;
  if (names.includes(query)) points = 100;
  else if (names.some((n) => n.startsWith(query))) points = 80;
  // Keywords rank below names: OpenTofu lists "Terraform" but is not Terraform.
  else if (keywords.includes(query)) points = 75;
  else if (tokens.every((t) => words.includes(t))) points = 70;
  else if (tokens.every((t) => words.some((w) => w.startsWith(t)))) points = 60;
  else if (query.length > 2 && names.some((n) => n.includes(query))) points = 40;
  else if (tokens.every((t) => t.length > 3 && words.some((w) => isOneEditApart(t, w)))) points = 20;
  const tier = points;
  // Architecture service icons first; AWS sub-resource icons last.
  if (icon.id.includes(":aws-res-")) points -= 15;
  else if (icon.cloud) points += 5;
  // Shorter names win, except between sources with the same name.
  return { tier, points: points - baseName(icon).length / 100 };
}

/** AWS sub-resource icons sort below weaker service matches. The cutoff still uses the real tier. */
function orderTier(icon: Icon, tier: number): number {
  return icon.id.includes(":aws-res-") ? tier - 15 : tier;
}

/** Lower sorts first: popular (any alias target), Azure and AWS, GCP, the rest, AWS sub-resources. */
function preference(icon: Icon, popular: Set<string>): number {
  if (popular.has(icon.id)) return 0;
  if (icon.id.includes(":aws-res-")) return 4;
  return icon.cloud ? CLOUD_RANK[icon.cloud] : 3;
}

function suggest(query: string, keys: string[]): string[] {
  return keys
    .filter((k) => k !== query && (k.startsWith(query.slice(0, 2)) || isOneEditApart(query, k)))
    .sort((a, b) => Number(isOneEditApart(query, b)) - Number(isOneEditApart(query, a)))
    .slice(0, 5);
}

/** Alias targets first (in alias order), then scored matches with weak ones cut. Pure. */
export function rankIcons(query: string, catalog: Icon[], aliases: AliasFile): Ranked {
  const q = normalize(query);
  if (!q) return { results: [], suggestions: [], bestCount: 0 };

  const table = flattenAliases(aliases);
  const popular = new Set([...table.values()].flatMap((entry) => entry.icons));
  const byId = new Map(catalog.map((icon) => [icon.id, icon]));
  const alias = findAlias(q, aliases);
  const targets = (alias?.entry.icons ?? []).flatMap((id) => byId.get(id) ?? []);
  const inCloud = targets.filter((icon) => icon.cloud === alias?.cloud);
  // Brand icons (Microsoft Fabric, Redis) have no cloud: keep them when the cloud has none of its own.
  const pinned = alias?.cloud && inCloud.length ? inCloud : targets;
  const pinnedIds = new Set(pinned.map((icon) => icon.id));

  const { name, cloudForm } = expandCompany(stripFiller(q));
  const best = (icon: Icon) => {
    const named = score(name, icon);
    const clouded = cloudForm ? score(cloudForm, icon) : named;
    return clouded.points > named.points ? clouded : named;
  };
  const scored = [...byId.values()]
    .filter((icon) => !pinnedIds.has(icon.id))
    .map((icon) => ({ icon, ...best(icon) }))
    .filter((m) => m.tier > 0)
    .sort(
      (a, b) =>
        orderTier(b.icon, b.tier) - orderTier(a.icon, a.tier) ||
        preference(a.icon, popular) - preference(b.icon, popular) ||
        b.points - a.points ||
        // thesvg is the primary source (its ids sort after "iconify:").
        b.icon.provider.localeCompare(a.icon.provider) ||
        a.icon.id.localeCompare(b.icon.id),
    );

  const solid = scored.some((m) => m.tier >= SOLID_TIER);
  const floor = pinned.length > 0 ? BESIDE_ALIAS_TIER : solid ? SOLID_TIER : 0;
  return {
    results: [...pinned, ...scored.filter((m) => m.tier >= floor).map((m) => m.icon)].slice(0, MAX_RESULTS),
    suggestions: pinned.length > 0 || solid ? [] : suggest(q, [...table.keys()]),
    bestCount: pinned.length,
  };
}
