import { describe, expect, it } from "vitest";
import { forClipboard } from "./svgText.js";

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
