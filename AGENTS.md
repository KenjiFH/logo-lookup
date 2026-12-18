# AGENTS.md

Guidance for AI coding agents working in this repo. Read this first.

## Project

**IconLookup (working name)**: a tool that lets developers type a shorthand like `aks`, get the official cloud service icon, and copy it to the clipboard as an image (the way a browser's "Copy image" works), so it can be pasted straight into an architecture diagram.

**Current phase: DEMO.** This is not production. Optimize for a working, impressive end-to-end loop built quickly. Do not add production machinery (see "Out of scope").

**Demo goal:** type a query, see results, press Enter or click, and the icon is on the clipboard. Paste into Excalidraw, Figma/FigJam and draw.io and confirm it looks right.

**Users:** SWE consultants who need professional, high-quality icons in client-facing architecture diagrams.

## Hard requirements (do not violate)

1. **Faithful icons; pixels allowed on the clipboard.** Never recolor, crop, rotate, distort, or "remove the background" from an icon. Preserve the original colors, `viewBox`, and aspect ratio. The server serves upstream bytes unchanged.
   - **PNG copies are allowed, to match a browser's "Copy image".** A copied PNG is rendered in the browser from the unmodified SVG, at high resolution, with a transparent background. Decided 2026-12-18: draw.io pasted SVG markup as raw code, and Excalidraw did too in text mode, while images copied from Google Images pasted as images everywhere. Which formats go in the copy (PNG alone, or PNG alongside SVG) is decided by the spike results in `docs/spike-clipboard.md`.
   - **SVG markup stays available** for targets that turn it into vectors. When copied as text, the one allowed difference is omitting a leading XML declaration (`web/src/svgText.ts`), because AWS files carry one and it appears to stop them pasting as icons.
2. **Shorthand must work.** `aks`, `eks`, `gke`, `s3`, `gcs`, `cosmos`, `sqs`, `k8s`, `pg`, `lb` and similar must resolve to the right icon. This is the core feature. Neither upstream API does it natively, so we own an alias layer (see below).
3. **Fast and keyboard-first.** The flow is type, arrow keys, Enter, paste. No modals, no signup, no extra clicks. Results should feel instant.
4. **Respect icon licensing.** Do not modify icons. Do not bundle large third-party icon sets into the repo without confirming the license. Fetch or cache at runtime where possible.

## Architecture (demo)

- **Frontend:** React + TypeScript + Vite. One page: search box, results grid, copy feedback.
- **Backend:** a small Node + TypeScript server (Hono) that:
  - holds the **alias table** and search logic
  - calls the upstream icon provider(s) and returns normalized results
  - caches responses in memory
  - serves the built frontend, so it deploys as one container
- **Providers:** behind a `Provider` interface so sources are swappable:
  - **Iconify** public API (`https://api.iconify.design`), documented search and SVG endpoints
  - **thesvg** (primary for cloud icons). Checked 2026-12-03: no search API; static index and SVG files, fetched from jsDelivr at a pinned commit, with GitHub raw as fallback (jsDelivr returns 403 for some files). Labels: AWS CC BY-ND 2.0, GCP Apache-2.0, Azure MIT. **The Azure label conflicts with Microsoft's terms** (diagrams, training, documentation only). Do not commit icons; review terms before any wider release.
  - Iconify's SVG endpoint reprocesses icons, so it is limited to `logos` and `devicon`, which supplement thesvg.
  - Official vendor sets (Azure, GCP, AWS) are the long-term source of truth, but not needed for the demo.
- **Deploy target:** Cloud Run (container). Keep the app stateless and listening on `$PORT`.

```
/
  AGENTS.md
  CLAUDE.md
  README.md
  package.json
  Dockerfile
  server/
    index.ts            # Hono app, routes, static serving
    providers/          # one file per provider, shared Provider interface
    search.ts           # alias resolution + fuzzy search + ranking
    validateAliases.ts  # rules for aliases.json, used at startup, in tests and check:aliases
    aliases.json        # shorthand -> service and exact icon ids, grouped aws/azure/gcp/multi
  web/
    index.html
    src/                # React app
  docs/
    spike-clipboard.md  # results of the clipboard test per target app
```

## Alias table

`server/aliases.json` maps shorthand to canonical names and search terms. This is the heart of the product.

- Keys are lowercase. Each entry lists the canonical service and the cloud(s) it applies to.
- Support multiple results for ambiguous shorthand (for example `lb` returns the AWS ELB, Azure Load Balancer, and GCP Load Balancing icons).
- Seed it with the ~50 most common services across AWS, Azure and GCP. Prefer breadth of the common services over completeness.
- Ranking: alias targets first, weak matches cut when strong ones exist; ties prefer alias targets, then Azure and AWS, then GCP. thesvg's `flags` and `auth-badges` collections are excluded.
- Company words (`msft`, `amzn`, `goog` and similar) can prefix any alias; they are mapped in `search.ts`, not repeated in `aliases.json`.
- Any search miss should fall back to fuzzy matching over the provider's results, never an empty page without a hint.

## Clipboard (known risk, test early)

Writing SVG to the clipboard behaves differently across browsers and target apps. Do not assume it works.

- Plain text gives each target the choice, and some paste it as raw code. The direction is an image copy like a browser's "Copy image": `image/png`, possibly with `image/svg+xml` or `text/html`, and no `text/plain`. The spike page tests these combinations against `text/plain` alone.
- Current app (`web/src/clipboard.ts`): Enter or click writes `image/png` only (512 px longest side, rendered and cached ahead of the copy for the first results, the selected tile and hovered tiles); Shift+Enter or Shift+click writes the SVG markup as `text/plain`. Change the image item there if the spike favours another combination.
- Record what actually works in `docs/spike-clipboard.md`, per target app (Excalidraw, Figma/FigJam, others as tested).
- Clipboard writes need a user gesture and a secure context (HTTPS or localhost).

## Commands

```
npm install        # install deps
npm run dev        # frontend + server in dev mode
npm run build      # build frontend and server
npm start          # run the production build on $PORT
npm run lint       # lint
npm run typecheck  # tsc --noEmit
npm test           # unit tests (alias, search, routes)
npm run bench      # time upstream sources and app requests (network)
npm run check:aliases  # live check that every alias target downloads
```

## Conventions

- TypeScript, strict mode. No `any` without a comment explaining why.
- Small files, plain functions. Prefer clarity over abstraction.
- Keep dependencies minimal. Ask before adding a heavy one.
- No secrets in the repo. Config via environment variables, documented in `README.md`.
- Test the alias and search logic (it is pure and easy to test). UI tests are optional for the demo.
- Handle upstream failures gracefully: show a clear message, never crash the page.

## Out of scope for the demo

Do not build these unless explicitly asked:

- Authentication, users, or org management
- A database or persistent storage
- A native Mac/Windows app, global hotkeys, or browser extension
- Icon editing, uploading, or custom icon sets
- Analytics, billing, admin UI
- Heavy CI/CD or infrastructure-as-code (a Dockerfile and a single deploy command are enough)

These belong to the MVP and Final phases. If a design choice would make them hard later, note it in a comment, but do not build them now.

## Definition of done (demo)

- Searching `aks`, `eks`, `gke`, `s3`, `cosmos` returns the expected official icons first.
- Enter or click copies the icon, rendered from the unmodified SVG, so it pastes as an image rather than code.
- Paste verified in at least Excalidraw and Figma/FigJam, with results recorded.
- Runs locally with one command and deploys to Cloud Run from the Dockerfile.
- `README.md` explains setup, env vars, and how to add aliases.

## When unsure

Prefer the simplest thing that keeps the demo loop working. If a requirement is ambiguous or a source's license or API is unverified, say so and ask rather than guess.
