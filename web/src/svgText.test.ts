import { describe, expect, it } from "vitest";
import { fitLongSide, forClipboard, svgSize } from "./svgText.js";

const svg = '<svg width="64px" viewBox="0 0 64 64"><title>a</title></svg>\n';

describe("forClipboard", () => {
  it("removes only a leading XML declaration", () => {
    expect(forClipboard(`<?xml version="1.0" encoding="UTF-8"?>\n${svg}`)).toBe(svg);
    expect(forClipboard(`\uFEFF<?xml version="1.0"?>\r\n${svg}`)).toBe(svg);
  });
  it("leaves other text unchanged", () => {
    expect(forClipboard(svg)).toBe(svg);
    const later = '<svg><desc><?xml version="1.0"?></desc></svg>';
    expect(forClipboard(later)).toBe(later);
    const stylesheet = '<?xml-stylesheet href="a.css"?><svg/>';
    expect(forClipboard(stylesheet)).toBe(stylesheet);
  });
});

describe("svgSize", () => {
  it("prefers width and height, as an <img> does, so the PNG is never stretched", () => {
    expect(svgSize('<svg width="18" height="18" viewBox="0 0 64 32">')).toEqual({ width: 18, height: 18 });
    expect(svgSize('<svg width="64px" height="48">')).toEqual({ width: 64, height: 48 });
  });
  it("falls back to the viewBox", () => {
    expect(svgSize('<svg width="18" viewBox="0 0 64 32">')).toEqual({ width: 64, height: 32 });
    expect(svgSize('<svg width="100%" height="100%" viewBox="0 0 64 32">')).toEqual({ width: 64, height: 32 });
    expect(svgSize('<svg viewBox="-1,-1, 24,24"/>')).toEqual({ width: 24, height: 24 });
    expect(svgSize('<?xml version="1.0"?>\n<svg xmlns="http://www.w3.org/2000/svg"\n  viewBox="0 0 18 18">')).toEqual({ width: 18, height: 18 });
  });
  it("gives up when nothing describes the shape", () => {
    expect(svgSize("<svg>")).toBeUndefined();
    expect(svgSize('<svg width="100%" height="100%">')).toBeUndefined();
    expect(svgSize('<svg data-width="5" data-height="5">')).toBeUndefined();
    expect(svgSize("not an svg")).toBeUndefined();
  });
});

describe("fitLongSide", () => {
  it("keeps the aspect ratio", () => {
    expect(fitLongSide({ width: 18, height: 18 }, 512)).toEqual({ width: 512, height: 512 });
    expect(fitLongSide({ width: 100, height: 25 }, 512)).toEqual({ width: 512, height: 128 });
    expect(fitLongSide({ width: 10, height: 40 }, 512)).toEqual({ width: 128, height: 512 });
  });
  it("never returns a zero side", () => {
    expect(fitLongSide({ width: 10000, height: 1 }, 512)).toEqual({ width: 512, height: 1 });
  });
});
