// Copies an icon as an image (the way a browser's "Copy image" works) or as SVG markup.
// The image is a PNG rendered in the browser from the unmodified SVG; see AGENTS.md rule 1.
import { fitLongSide, forClipboard, svgSize } from "./svgText";

export type CopyFormat = "image" | "svg";

/** Longest side of the copied PNG, in pixels. */
const PNG_LONG_SIDE = 512;
/** Used only when the SVG states no size at all. */
const FALLBACK_SIZE = { width: 1, height: 1 };
const MAX_ENTRIES = 100;
const CANNOT_DRAW = "The browser could not draw the icon.";

interface Entry {
  url: string;
  /** SVG markup minus any XML declaration, once downloaded. */
  text?: string;
  promise: Promise<string>;
  /** The rendered PNG, once ready. */
  png?: Blob;
  pngPromise?: Promise<Blob>;
}

const cache = new Map<string, Entry>();

/** Dev-only cache and timing log (Chrome: set the console level to Verbose). Removed from builds. */
const debug = import.meta.env.DEV
  ? (url: string, message: string) => console.debug(`[clipboard] ${url.split("/").pop()}: ${message}`)
  : () => {};

function load(url: string): Entry {
  const cached = cache.get(url);
  if (cached) {
    debug(url, `SVG cache hit (${cached.text === undefined ? "still downloading" : "ready"})`);
    return cached;
  }

  debug(url, "SVG cache miss, downloading");
  const started = performance.now();
  const entry: Entry = {
    url,
    promise: fetch(url).then(async (response) => {
      if (!response.ok) throw new Error(`Could not download the icon (HTTP ${response.status}).`);
      const text = forClipboard(await response.text());
      entry.text = text;
      debug(url, `SVG downloaded in ${Math.round(performance.now() - started)} ms`);
      return text;
    }),
  };
  cache.set(url, entry);
  // Drop the oldest; it is simply fetched and rendered again if needed.
  if (cache.size > MAX_ENTRIES) {
    const oldest = cache.keys().next().value as string;
    cache.delete(oldest);
    debug(oldest, "evicted");
  }
  // Forget failures so the next attempt fetches again.
  entry.promise.catch(() => {
    if (cache.get(url) === entry) cache.delete(url);
  });
  return entry;
}

/** Starts the PNG render once, and remembers the result. */
function pngOf(entry: Entry): Promise<Blob> {
  if (!entry.pngPromise) {
    const promise = entry.promise.then((svg) => {
      const started = performance.now();
      return renderPng(svg).then(
        (blob) => {
          debug(entry.url, `PNG rendered in ${Math.round(performance.now() - started)} ms (${blob.size} bytes)`);
          return blob;
        },
        (error: unknown) => {
          debug(entry.url, `PNG render failed after ${Math.round(performance.now() - started)} ms`);
          throw error;
        },
      );
    });
    entry.pngPromise = promise;
    promise.then(
      (blob) => (entry.png = blob),
      () => {
        // Let the next copy try again.
        if (entry.pngPromise === promise) entry.pngPromise = undefined;
      },
    );
  }
  return entry.pngPromise;
}

/** Draws the SVG, as downloaded, onto a transparent canvas. Only the canvas size is chosen here. */
async function renderPng(svg: string): Promise<Blob> {
  const url = URL.createObjectURL(new Blob([svg], { type: "image/svg+xml" }));
  try {
    const image = new Image();
    image.src = url;
    await image.decode().catch(() => {
      throw new Error(CANNOT_DRAW);
    });
    const natural = { width: image.naturalWidth, height: image.naturalHeight };
    const own = svgSize(svg) ?? (natural.width > 0 && natural.height > 0 ? natural : FALLBACK_SIZE);
    const { width, height } = fitLongSide(own, PNG_LONG_SIDE);

    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const context = canvas.getContext("2d");
    if (!context) throw new Error(CANNOT_DRAW);
    context.drawImage(image, 0, 0, width, height);
    return await new Promise<Blob>((resolve, reject) =>
      canvas.toBlob(
        (blob) => (blob ? resolve(blob) : reject(new Error(CANNOT_DRAW))),
        "image/png",
      ),
    );
  } finally {
    URL.revokeObjectURL(url);
  }
}

/** Download and render ahead of time, so the copy can happen inside the user gesture. */
export function prefetchIcon(url: string): void {
  const entry = load(url);
  pngOf(entry).catch(() => {}); // Reported when the user copies.
}

function canWriteItems(): boolean {
  return typeof ClipboardItem !== "undefined" && typeof navigator.clipboard?.write === "function";
}

/** The clipboard item for a copy. Values may be promises: that keeps the user gesture in Safari. */
function itemFor(entry: Promise<Entry>, format: CopyFormat): ClipboardItem {
  if (format === "image") {
    // PNG only: with no text on the clipboard, no target can paste the icon as code.
    return new ClipboardItem({ "image/png": entry.then((e) => e.png ?? pngOf(e)) });
  }
  return new ClipboardItem({
    "text/plain": entry
      .then((e) => e.text ?? e.promise)
      .then((text) => new Blob([text], { type: "text/plain" })),
  });
}

function checkClipboard(format: CopyFormat): void {
  if (!navigator.clipboard) {
    throw new Error("Clipboard is unavailable. Open the app over HTTPS or on localhost.");
  }
  if (format === "image" && !canWriteItems()) {
    throw new Error("This browser cannot copy images. Shift+Enter copies the SVG code instead.");
  }
}

/** Must be called directly from a click or key handler, with no await before it. */
export async function copyIcon(url: string, format: CopyFormat): Promise<void> {
  checkClipboard(format);
  const entry = load(url);

  if (format === "image") {
    // A ready Blob is written as is; otherwise the clipboard waits for the render.
    debug(url, entry.png ? "copy: PNG cache hit" : "copy: PNG not ready, clipboard waits for it");
    if (entry.png) return navigator.clipboard.write([new ClipboardItem({ "image/png": entry.png })]);
    return navigator.clipboard.write([itemFor(Promise.resolve(entry), "image")]);
  }

  if (entry.text !== undefined) return navigator.clipboard.writeText(entry.text);
  if (canWriteItems()) return navigator.clipboard.write([itemFor(Promise.resolve(entry), "svg")]);
  return navigator.clipboard.writeText(await entry.promise);
}

/**
 * Copy an icon that is not known yet (Enter pressed while searching). Call directly from the
 * key handler: the clipboard gets a promise, which keeps the user gesture.
 */
export async function copyIconWhenKnown(url: Promise<string>, format: CopyFormat): Promise<void> {
  checkClipboard(format);
  if (!canWriteItems()) throw new Error("Still searching. Press Enter again.");
  return navigator.clipboard.write([itemFor(url.then(load), format)]);
}

/** For the dev-only iconCaches() console helper. */
export function iconCacheStats(): string {
  const entries = [...cache.values()];
  const downloading = entries.filter((e) => e.text === undefined).length;
  const pngs = entries.flatMap((e) => (e.png ? [e.png] : []));
  const rendering = entries.filter((e) => e.pngPromise && !e.png).length;
  const megabytes = (pngs.reduce((sum, png) => sum + png.size, 0) / 1e6).toFixed(2);
  return (
    `svg: ${cache.size}/${MAX_ENTRIES} icons (${downloading} still downloading), ` +
    `png: ${pngs.length} rendered (${rendering} in progress), ${megabytes} MB`
  );
}
