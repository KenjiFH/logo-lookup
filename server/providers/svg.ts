const PROLOG = /^(\s+|<\?[\s\S]*?\?>|<!--[\s\S]*?-->|<!DOCTYPE[^>[]*(\[[\s\S]*?\])?\s*>)*/i;

/** Returns the bytes untouched, or throws if they are not an SVG document (e.g. an HTML error page). */
export function assertSvg(bytes: Uint8Array): Uint8Array {
  const text = new TextDecoder().decode(bytes); // The decoder drops a BOM.
  if (!/^<svg[\s/>]/.test(text.replace(PROLOG, ""))) throw new Error("Upstream did not return an SVG");
  return bytes;
}
