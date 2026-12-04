/**
 * Drops a leading XML declaration so paste targets see text that starts with "<svg".
 * Nothing else changes: the declaration describes the file, not the drawing.
 */
export function forClipboard(svg: string): string {
  return svg.replace(/^\uFEFF?<\?xml\s[^>]*\?>\s*/, "");
}
