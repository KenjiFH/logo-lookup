// Live check: every alias target must be fetchable upstream. Run: npm run check:aliases
import aliasData from "./aliases.json" with { type: "json" };
import { iconify } from "./providers/iconify.js";
import { thesvg } from "./providers/thesvg.js";

const ids = new Set(Object.values(aliasData).flatMap((g) => Object.values(g as Record<string, { icons: string[] }>).flatMap((e) => e.icons)));
const bad: string[] = [];
for (const id of ids) {
  const [provider, ...rest] = id.split(":");
  const source = provider === "iconify" ? iconify : thesvg;
  const svg = await source.getSvg(rest.join(":")).catch(() => null);
  if (!svg) bad.push(id);
}
console.log(`${ids.size} alias targets checked, ${bad.length} failed`, bad);
process.exit(bad.length ? 1 : 0);
