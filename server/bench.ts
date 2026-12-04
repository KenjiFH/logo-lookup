// Speed check against the live sources. Run: npm run bench
import { createApp } from "./app.js";
import { get } from "./providers/fetch.js";
import { BASE, FALLBACK } from "./providers/thesvg.js";

const RUNS = 5;
const ICON = "/public/icons/azure-kubernetes-services/default.svg";
const ICONIFY = "https://api.iconify.design";

const ms = (n: number) => `${n.toFixed(n < 10 ? 1 : 0)}ms`;

/** Time until the whole body is read. */
async function timed(request: () => Response | Promise<Response>) {
  const start = performance.now();
  try {
    const response = await request();
    const size = (await response.arrayBuffer()).byteLength;
    return { time: performance.now() - start, status: String(response.status), size, ok: response.ok };
  } catch (error) {
    const status = error instanceof Error ? error.name : "failed";
    return { time: performance.now() - start, status, size: 0, ok: false };
  }
}

console.log(`Upstream, ${RUNS} runs each (median / slowest of successful runs)`);
const upstream: [string, string][] = [
  ["jsDelivr index", `${BASE}/src/data/icons.json`],
  ["jsDelivr SVG", `${BASE}${ICON}`],
  ["GitHub raw index", `${FALLBACK}/src/data/icons.json`],
  ["GitHub raw SVG", `${FALLBACK}${ICON}`],
  ["Iconify search", `${ICONIFY}/search?query=redis&prefixes=logos,devicon`],
  ["Iconify SVG", `${ICONIFY}/logos/redis.svg?height=none`],
];
for (const [name, url] of upstream) {
  const runs = [];
  for (let i = 0; i < RUNS; i++) runs.push(await timed(() => get(url)));
  const good = runs.filter((r) => r.ok).map((r) => r.time).sort((a, b) => a - b);
  const times = good.length ? `${ms(good[Math.floor(good.length / 2)]!)} / ${ms(good.at(-1)!)}` : "no successful run";
  const statuses = [...new Set(runs.map((r) => r.status))].join(",");
  const size = Math.max(...runs.map((r) => r.size));
  console.log(`  ${name.padEnd(18)} ${times.padEnd(20)} ${good.length}/${RUNS} ok  status ${statuses}  ${size} bytes`);
}

console.log("\nApp, in process (first request / repeated). Only the very first search loads the thesvg index.");
const app = createApp();
async function pair(label: string, path: string) {
  const first = await timed(() => app.request(path));
  const again = await timed(() => app.request(path));
  console.log(`  ${label.padEnd(18)} ${ms(first.time)} (${first.status}) / ${ms(again.time)} (${again.status})`);
}
for (const query of ["aks", "s3", "cosmos"]) {
  await pair(`search ${query}`, `/api/search?q=${query}`);
  const found = (await (await app.request(`/api/search?q=${query}`)).json()) as { results: { svgUrl: string }[]; warnings: string[] };
  for (const warning of found.warnings) console.log(`  warning: ${warning}`);
  const url = found.results[0]?.svgUrl;
  if (url) await pair(`icon ${query}`, url);
}
