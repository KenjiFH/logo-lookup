/**
 * Drops a leading XML declaration so paste targets see text that starts with "<svg".
 * Nothing else changes: the declaration describes the file, not the drawing.
 */
export function forClipboard(svg: string): string {
  return svg.replace(/^\uFEFF?<\?xml\s[^>]*\?>\s*/, "");
}

export interface Size {
  width: number;
  height: number;
}

/** Scales a size so its longest side is longSide, keeping the aspect ratio. */
export function fitLongSide(size: Size, longSide: number): Size {
  const scale = longSide / Math.max(size.width, size.height);
  return {
    width: Math.max(1, Math.round(size.width * scale)),
    height: Math.max(1, Math.round(size.height * scale)),
  };
}

/**
 * The size the SVG renders at, read from the root <svg>: plain width and height when both are
 * set (an <img> uses those, fitting the viewBox inside), else the viewBox. Undefined when
 * neither gives a usable size. Reads only; the SVG is never changed.
 */
export function svgSize(svg: string): Size | undefined {
  const root = /<svg\b[^>]*>/i.exec(svg)?.[0];
  if (!root) return undefined;
  const attr = (name: string) => new RegExp(`\\s${name}\\s*=\\s*["']([^"']*)["']`, "i").exec(root)?.[1];

  // Percentages say nothing about the drawing's shape.
  const length = (value: string | undefined) => (value && !value.includes("%") ? parseFloat(value) : NaN);
  const width = length(attr("width"));
  const height = length(attr("height"));
  if (width > 0 && height > 0) return { width, height };

  const box = attr("viewBox")?.trim().split(/[\s,]+/).map(Number);
  return box && box.length === 4 && box[2]! > 0 && box[3]! > 0 ? { width: box[2]!, height: box[3]! } : undefined;
}
