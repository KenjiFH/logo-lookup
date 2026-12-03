import { serve } from "@hono/node-server";
import { serveStatic } from "@hono/node-server/serve-static";
import { relative } from "node:path";
import { fileURLToPath } from "node:url";
import { createApp } from "./app.js";
import { thesvg } from "./providers/thesvg.js";

const app = createApp();
// Built layout is dist/server + dist/web. In dev, Vite serves the frontend instead.
const webRoot = relative(process.cwd(), fileURLToPath(new URL("../web", import.meta.url)));
app.use("/*", serveStatic({ root: webRoot }));

const port = Number(process.env.PORT ?? 8080);
serve({ fetch: app.fetch, port }, () => console.log(`Listening on http://localhost:${port}`));

// Warm the index so the first search is fast.
thesvg.search("").catch((error: unknown) => console.warn("index warm-up failed:", error));
