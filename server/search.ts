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
}

const MAX_RESULTS = 48;
/** Below this, a match is a guess and we also offer suggestions. */
const WEAK_SCORE = 40;

export function normalize(text: string): string {
  return text.toLowerCase().replace(/[^a-z0-9+#]+/g, " ").trim();
}

export function flattenAliases(aliases: AliasFile): Map<string, AliasEntry> {
  return new Map(Object.values(aliases).flatMap((group) => Object.entries(group)));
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

function score(query: string, icon: Icon): number {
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
  if (points === 0) return 0;

  // Architecture service icons first; AWS sub-resource icons last.
  if (icon.id.includes(":aws-res-")) points -= 15;
  else if (icon.cloud) points += 5;
  // Shorter names win, except between sources with the same name.
  return points - baseName(icon).length / 100;
}

function suggest(query: string, keys: string[]): string[] {
  return keys
    .filter((k) => k !== query && (k.startsWith(query.slice(0, 2)) || isOneEditApart(query, k)))
    .sort((a, b) => Number(isOneEditApart(query, b)) - Number(isOneEditApart(query, a)))
    .slice(0, 5);
}

/** Alias targets first (in alias order), then scored matches. Pure. */
export function rankIcons(query: string, catalog: Icon[], aliases: AliasFile): Ranked {
  const q = normalize(query);
  if (!q) return { results: [], suggestions: [] };

  const table = flattenAliases(aliases);
  const byId = new Map(catalog.map((icon) => [icon.id, icon]));
  const alias = table.get(q);
  const pinned = (alias?.icons ?? []).flatMap((id) => byId.get(id) ?? []);
  const pinnedIds = new Set(pinned.map((icon) => icon.id));

  const scored = [...byId.values()]
    .filter((icon) => !pinnedIds.has(icon.id))
    .map((icon) => ({ icon, points: score(q, icon) }))
    .filter((m) => m.points > 0)
    .sort(
      (a, b) =>
        b.points - a.points ||
        // thesvg is the primary source (its ids sort after "iconify:").
        b.icon.provider.localeCompare(a.icon.provider) ||
        a.icon.id.localeCompare(b.icon.id),
    );

  const strong = pinned.length > 0 || (scored[0]?.points ?? 0) >= WEAK_SCORE;
  return {
    results: [...pinned, ...scored.map((m) => m.icon)].slice(0, MAX_RESULTS),
    suggestions: strong ? [] : suggest(q, [...table.keys()]),
  };
}
