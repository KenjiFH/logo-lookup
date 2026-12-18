# Clipboard spike

Which copy strategy survives pasting an unmodified SVG into diagramming tools. Results are entered only from what a person observed. The matrix below has not been filled in; two reports about the app are recorded under Notes.

## Serve the page

```sh
python3 -m http.server 8765 --bind 127.0.0.1 --directory /Users/kenjifahselt/Desktop/logo-lookup/docs/spike
```

Open http://localhost:8765/ (localhost is a secure context; do not open the file directly or use a LAN IP). Stop with Ctrl+C. Network access is needed: icons are fetched at page load and are not stored in the repo.

## Icons

| ID | Icon | Source | What it probes |
|----|------|--------|----------------|
| A | Azure Kubernetes Service | thesvg `azure-kubernetes-services` | 18x18 size, gradients, transparency |
| B | Amazon S3 | thesvg `aws-amazon-simple-storage-service` | 64px size, opaque square background |
| C | Google Kubernetes Engine | thesvg `gcp-google-kubernetes-engine` | 24px size, CSS classes in `<style>`, transparency |
| D | Amazon EKS | Iconify `logos/aws-eks?height=none` | no width/height: what size does it paste at? |

thesvg files are pinned to commit `2edbd11e7706d7c4b0b5cc0f9fd638a1830f76e4` on jsDelivr. The Iconify URL is not pinned.

## Test steps

1. Open the page. Note the top line (secure context, `image/svg+xml` support, user agent). Check that all four icons show an SVG and a PNG preview.
2. Click a copy button and confirm the status bar says "Copied". If it says "FAILED", record the error.
3. Click an empty spot on a blank canvas in the target and press Cmd+V.
4. Record in the matrix:
   - Pasted: yes or no (include any error message)
   - As: vector (editable shapes), image, or text
   - Look: colors and gradients, aspect ratio, transparency (put a colored shape behind it; only meaningful for A and C), sharpness at 800% zoom
   - Size: width x height on paste, if the target shows it
5. Repeat for each icon, strategy and target. Copy again before switching strategy.

Strategies 4 to 6 put several formats in one copy; the target chooses which to read. Strategy 5 is closest to a browser's "Copy image" (pixels plus an `<img>` in HTML). Strategy 6 shows whether a target prefers text when an image is also present.

In Excalidraw, test with the selection tool and again with the text tool active, since the user saw different results between them.

Suggested order if short on time: strategies 3 and 5 for icon A in all four targets, then 4 and 6, then the remaining icons.

Optional: on the test page, click the dashed box and press Cmd+V to see which clipboard types are present and whether the text is identical to the source. For comparison, use "Copy image" on a Google Images result and paste it into the box: the types listed are what a known-good image copy carries. This shows what this browser hands back on paste, not what a target does with it.

If a strategy is disabled as unsupported, record "not supported" with the browser version for that row.

## Environment

| Browser and version | OS | `image/svg+xml` supported | Date |
|---|---|---|---|
| UNTESTED | UNTESTED | UNTESTED | UNTESTED |

If you test a second browser, copy the matrix for it.

## Results matrix

Cell format: pasted / as / look / size.

### A. Azure AKS (18x18, gradients)

| Strategy | Excalidraw | Figma | FigJam | draw.io |
|---|---|---|---|---|
| 1: text/plain | UNTESTED | UNTESTED | UNTESTED | UNTESTED |
| 2: image/svg+xml | UNTESTED | UNTESTED | UNTESTED | UNTESTED |
| 3: PNG | UNTESTED | UNTESTED | UNTESTED | UNTESTED |
| 4: PNG + image/svg+xml | UNTESTED | UNTESTED | UNTESTED | UNTESTED |
| 5: PNG + text/html | UNTESTED | UNTESTED | UNTESTED | UNTESTED |
| 6: PNG + text/plain | UNTESTED | UNTESTED | UNTESTED | UNTESTED |

### B. AWS S3 (64px)

| Strategy | Excalidraw | Figma | FigJam | draw.io |
|---|---|---|---|---|
| 1: text/plain | UNTESTED | UNTESTED | UNTESTED | UNTESTED |
| 2: image/svg+xml | UNTESTED | UNTESTED | UNTESTED | UNTESTED |
| 3: PNG | UNTESTED | UNTESTED | UNTESTED | UNTESTED |
| 4: PNG + image/svg+xml | UNTESTED | UNTESTED | UNTESTED | UNTESTED |
| 5: PNG + text/html | UNTESTED | UNTESTED | UNTESTED | UNTESTED |
| 6: PNG + text/plain | UNTESTED | UNTESTED | UNTESTED | UNTESTED |

### C. GCP GKE (24px, CSS classes)

| Strategy | Excalidraw | Figma | FigJam | draw.io |
|---|---|---|---|---|
| 1: text/plain | UNTESTED | UNTESTED | UNTESTED | UNTESTED |
| 2: image/svg+xml | UNTESTED | UNTESTED | UNTESTED | UNTESTED |
| 3: PNG | UNTESTED | UNTESTED | UNTESTED | UNTESTED |
| 4: PNG + image/svg+xml | UNTESTED | UNTESTED | UNTESTED | UNTESTED |
| 5: PNG + text/html | UNTESTED | UNTESTED | UNTESTED | UNTESTED |
| 6: PNG + text/plain | UNTESTED | UNTESTED | UNTESTED | UNTESTED |

### D. AWS EKS, Iconify (no width/height)

| Strategy | Excalidraw | Figma | FigJam | draw.io |
|---|---|---|---|---|
| 1: text/plain | UNTESTED | UNTESTED | UNTESTED | UNTESTED |
| 2: image/svg+xml | UNTESTED | UNTESTED | UNTESTED | UNTESTED |
| 3: PNG | UNTESTED | UNTESTED | UNTESTED | UNTESTED |
| 4: PNG + image/svg+xml | UNTESTED | UNTESTED | UNTESTED | UNTESTED |
| 5: PNG + text/html | UNTESTED | UNTESTED | UNTESTED | UNTESTED |
| 6: PNG + text/plain | UNTESTED | UNTESTED | UNTESTED | UNTESTED |

## Notes

**2026-12-03, reported by the user, testing the app (not this page).** Target app, browser and OS were not stated.

- Before: AWS icons (for example S3 and Kafka/MSK) pasted as raw XML text.
- Change: the app now omits the leading `<?xml ...?>` declaration from the copied `text/plain` (commit `6f04cf8`).
- After: "aws icons paste correctly now".
- Not reported: editable vector or image, colors, aspect ratio, sharpness, size.

The spike page copies files with the declaration still in place, so it does not reproduce what the app copies.

**2026-12-18, reported by the user, testing the app (text/plain SVG markup).** Browser and OS not stated.

- Excalidraw: pastes as an image with one tool active, but as raw text when the text option is chosen.
- draw.io: pastes as raw text either way.
- Comparison: an image copied from Google Images pasted as an image in these services every time, and was not accepted as text, even with the text box option.
- Decision taken from this: the copy will move to image formats (PNG rendered from the unmodified SVG); AGENTS.md hard requirement 1 updated. Strategies 4 to 6 were added to the spike page to choose the exact combination.

## Recommendation

None until results are reported.
