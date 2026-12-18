# IconLookup (demo)

Type a shorthand like `aks`, press Enter, and the icon is on your clipboard as an image, ready to paste into a diagram.

## Run

Needs Node 22.13 or later and network access (icons are fetched at runtime).

```sh
npm install
npm run dev     # http://localhost:5173 (API on 8080)
```

Production build: `npm run build && npm start`, then http://localhost:8080.

Checks: `npm run typecheck`, `npm run lint`, `npm test`. `npm run check:aliases` also downloads every alias target to confirm it exists (needs network).

Keys: arrows to select, Enter or click to copy as an image (PNG), Shift+Enter or Shift+click to copy the SVG code, Esc to clear. The top 5 results show first (all alias matches if there are more); select the "+ N more" tile and press Enter, or click it, to show the rest.

## Environment variables

| Name | Default | Purpose |
|---|---|---|
| `PORT` | `8080` | Server port. Leave at 8080 for `npm run dev`, which proxies there. |
| `THESVG_REF` | pinned commit | thesvg git ref to fetch the index and icons from. |

## Adding aliases

Edit `server/aliases.json`. It has four groups: `aws`, `azure`, `gcp` and `multi`.

```json
"aks": { "service": "Azure Kubernetes Service", "clouds": ["azure"], "icons": ["thesvg:azure-kubernetes-services"] }
```

- Keys are lowercase, unique across all groups and sorted within a group.
- `icons` are exact ids, most likely first: `thesvg:<slug>` or `iconify:<logos|devicon>:<name>`.
- Run `npm test` and `npm run check:aliases` afterwards.

## Deploy to Cloud Run

```sh
gcloud run deploy icon-lookup --source . --region <region> --no-allow-unauthenticated
```

This command has not been run yet. The service is private as written; read the licensing notes before making it public (`--allow-unauthenticated`).

## Icon sources and licensing

No icons are stored in this repo. The server fetches and caches them in memory.

| Source | Used for | License as labelled |
|---|---|---|
| [thesvg](https://github.com/glincker/thesvg) via jsDelivr, GitHub raw as fallback | AWS, Azure, GCP and brand icons | AWS: CC BY-ND 2.0, Azure: MIT, GCP: Apache-2.0 |
| [Iconify](https://iconify.design) | Extra results from `logos` and `devicon` | CC0-1.0, MIT |

- **Azure label conflict:** [Microsoft's terms](https://learn.microsoft.com/en-us/azure/architecture/icons/) permit these icons in architecture diagrams, training material and documentation only, and forbid cropping, flipping, rotating or distorting them. Do not rely on the "MIT" label.
- thesvg is a third-party mirror and may lag the vendors' current sets. It was not compared byte for byte with the vendor downloads.
- Iconify serves its own processed copy of an icon, not the original file. We request `?height=none` and pass the response through.
- The image copy is a 512 px PNG (longest side) with a transparent background, drawn in the browser from the unmodified SVG, similar to a browser's "Copy image" (which also adds HTML; the app copies the PNG alone). It is pixels, not vectors: use Shift+Enter where editable vectors matter.
- Copying the SVG code removes a leading XML declaration (present on most AWS icons); the drawing is untouched. AWS icons are labelled CC BY-ND, so include this in any license review.
- Trademarks belong to their owners. Review all terms before any use beyond this demo.

## Measuring speed

`npm run bench` times thesvg (jsDelivr and GitHub raw), Iconify, and the app's first and cached requests. It needs network access. Results depend on your connection and on CDN caching, and leave out browser time.

## Company words

`msft`, `ms` or `microsoft` (Azure), `amzn` or `amazon` (AWS) and `goog` or `google` (GCP) can go in front of any alias, such as `msft fabric` or `amzn s3`. The table is in `server/search.ts`.

## Known limits

- Upstream data is checked: invalid index entries are skipped, non-SVG responses are refused, and an invalid `aliases.json` stops the server with a list of problems.
- Weak matches are hidden when strong ones exist, so a partial word inside a longer name may not appear. Flags and sign-in badges are not searchable.
- Search gives each source 3s, then shows a warning and Retry. Copying a single icon can still take up to 16s if the source is not responding.
- Pasting the image copy into Excalidraw, Figma/FigJam and draw.io is untested. See `docs/spike-clipboard.md`.
- The image copy needs a browser that can write images to the clipboard; otherwise the app says so and Shift+Enter still copies the code.
- No icon found for Microsoft Entra ID or Azure Container Apps as a service.
