// Copies the SVG markup as served, minus any XML declaration, as text/plain only.
// image/svg+xml and PNG are deliberately left out until the manual spike decides.
import { forClipboard } from "./svgText";

interface Entry {
  text?: string;
  promise: Promise<string>;
}

const MAX_ENTRIES = 100;
const cache = new Map<string, Entry>();

function load(url: string): Entry {
  const cached = cache.get(url);
  if (cached) return cached;

  const entry: Entry = {
    promise: fetch(url).then(async (response) => {
      if (!response.ok) throw new Error(`Could not download the icon (HTTP ${response.status}).`);
      const text = forClipboard(await response.text());
      entry.text = text;
      return text;
    }),
  };
  cache.set(url, entry);
  // Drop the oldest; it is simply fetched again if needed.
  if (cache.size > MAX_ENTRIES) cache.delete(cache.keys().next().value as string);
  // Forget failures so the next attempt fetches again.
  entry.promise.catch(() => cache.delete(url));
  return entry;
}

/** Fetch ahead of time so the copy can happen inside the user gesture. */
export function prefetchSvg(url: string): void {
  load(url);
}

/** Must be called directly from a click or key handler, with no await before it. */
export async function copySvg(url: string): Promise<void> {
  if (!navigator.clipboard) {
    throw new Error("Clipboard is unavailable. Open the app over HTTPS or on localhost.");
  }
  const entry = load(url);
  if (entry.text !== undefined) return navigator.clipboard.writeText(entry.text);

  // Not downloaded yet: hand the clipboard a promise so Safari keeps the user gesture.
  if (typeof ClipboardItem !== "undefined" && typeof navigator.clipboard.write === "function") {
    const blob = entry.promise.then((text) => new Blob([text], { type: "text/plain" }));
    return navigator.clipboard.write([new ClipboardItem({ "text/plain": blob })]);
  }
  return navigator.clipboard.writeText(await entry.promise);
}

/**
 * Copy an icon that is not known yet (Enter pressed while searching). Call directly from the
 * key handler: the clipboard gets a promise, which keeps the user gesture.
 */
export async function copySvgWhenKnown(url: Promise<string>): Promise<void> {
  if (!navigator.clipboard?.write || typeof ClipboardItem === "undefined") {
    throw new Error("Still searching. Press Enter again.");
  }
  const blob = url
    .then((known) => load(known).promise)
    .then((text) => new Blob([text], { type: "text/plain" }));
  return navigator.clipboard.write([new ClipboardItem({ "text/plain": blob })]);
}
