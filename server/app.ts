import { Hono } from "hono";
import aliasData from "./aliases.json" with { type: "json" };
import { iconify, iconifyIcon } from "./providers/iconify.js";
import { thesvg } from "./providers/thesvg.js";
import type { Icon, Provider, SearchResponse } from "./providers/types.js";
import { validateAliases } from "./validateAliases.js";
import { expandCompany, findAlias, flattenAliases, normalize, rankIcons, stripFiller, type AliasFile } from "./search.js";

const problems = validateAliases(aliasData);
if (problems.length) throw new Error(`Invalid aliases.json:\n${problems.join("\n")}`);
const aliases = aliasData as unknown as AliasFile; // JSON widens clouds to string[]; checked above.

/** Rejects after `ms`. The work itself keeps running, so a cached load can still finish. */
function withDeadline<T>(work: Promise<T>, ms: number): Promise<T> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(`no answer within ${ms}ms`)), ms);
    work.then(resolve, reject).finally(() => clearTimeout(timer));
  });
}

export function createApp(providers: Provider[] = [thesvg, iconify], { searchDeadlineMs = 3000 } = {}): Hono {
  const app = new Hono();
  // Iconify alias targets need no search call, so they resolve even if its search is down.
  const pinnedIconify = [...flattenAliases(aliases).values()]
    .flatMap((entry) => entry.icons)
    .filter((id) => id.startsWith("iconify:"))
    .flatMap((id) => iconifyIcon(id.slice("iconify:".length)) ?? []);

  app.get("/api/search", async (c) => {
    const query = normalize((c.req.query("q") ?? "").slice(0, 64));
    const warnings: string[] = [];
    const catalog: Icon[] = [...pinnedIconify];
    if (query) {
      const found = await Promise.allSettled(providers.map((p) => withDeadline(p.search(expandCompany(stripFiller(query)).name), searchDeadlineMs)));
      found.forEach((result, i) => {
        if (result.status === "fulfilled") catalog.push(...result.value);
        else {
          console.warn(`${providers[i]?.id} search failed:`, result.reason);
          warnings.push(`${providers[i]?.id} is unavailable, results may be incomplete.`);
        }
      });
    }
    // Every source answered, so an absent alias target means a broken id.
    if (query && warnings.length === 0) {
      const known = new Set(catalog.map((icon) => icon.id));
      const missing = findAlias(query, aliases)?.entry.icons.filter((id) => !known.has(id) && providers.some((p) => id.startsWith(`${p.id}:`)));
      if (missing?.length) console.warn(`alias "${query}" targets not found:`, missing.join(", "));
    }
    return c.json({ query, warnings, ...rankIcons(query, catalog, aliases) } satisfies SearchResponse);
  });

  app.get("/api/icon/:provider/:file", async (c) => {
    const provider = providers.find((p) => p.id === c.req.param("provider"));
    const file = c.req.param("file");
    if (!provider || !file.endsWith(".svg")) return c.text("Not found", 404);
    try {
      const svg = await provider.getSvg(file.slice(0, -".svg".length));
      if (!svg) return c.text("Not found", 404);
      return c.body(svg as Uint8Array<ArrayBuffer>, 200, {
        "content-type": "image/svg+xml",
        "cache-control": "public, max-age=3600",
        // Upstream SVGs are untrusted: block scripts if opened directly.
        "content-security-policy": "default-src 'none'; style-src 'unsafe-inline'; sandbox",
        "x-content-type-options": "nosniff",
      });
    } catch (error) {
      console.warn("icon fetch failed:", error);
      return c.text("Icon source is unavailable", 502);
    }
  });

  return app;
}
