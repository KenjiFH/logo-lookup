import { afterEach, describe, expect, it, vi } from "vitest";
import { assertSvg } from "./providers/svg.js";
import { validateAliases } from "./validateAliases.js";

const bytes = (text: string) => new TextEncoder().encode(text);

describe("assertSvg", () => {
  it.each([
    "<svg/>",
    '\uFEFF<?xml version="1.0"?>\n<!-- made by x -->\n<svg viewBox="0 0 1 1"></svg>',
    '<!DOCTYPE svg PUBLIC "-//W3C//DTD SVG 1.1//EN" "a.dtd">\n<svg></svg>',
  ])("returns the same bytes for %s", (text) => {
    const input = bytes(text);
    expect(assertSvg(input)).toBe(input);
  });
  it.each(["", "<!DOCTYPE html><html><svg/></html>", "Package size exceeded", "<!-- <svg> -->"])("rejects %s", (text) => {
    expect(() => assertSvg(bytes(text))).toThrow();
  });
});

describe("thesvg index", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.resetModules();
  });
  const load = async (index: unknown) => {
    vi.stubGlobal("fetch", async () => Response.json(index));
    return (await import("./providers/thesvg.js")).thesvg.search("x");
  };
  const good = { slug: "redis", title: "Redis", license: "test", variants: { default: "/a.svg" }, aliases: [1] };

  it("skips invalid entries", async () => {
    const found = await load([null, { slug: "x" }, { ...good, slug: "y", variants: null }, good]);
    expect(found.map((i) => [i.id, i.keywords])).toEqual([["thesvg:redis", undefined]]);
  });
  it.each([[{}], [[]], [[{ slug: "x" }]]])("rejects an unusable index %j", async (index) => {
    await expect(load(index)).rejects.toThrow("thesvg index");
  });
});

describe("validateAliases", () => {
  const entry = { service: "S", clouds: ["aws"], icons: ["thesvg:aws-x"] };
  const file = (value: unknown, key = "s", group = "multi") => ({ aws: {}, azure: {}, gcp: {}, multi: {}, [group]: { [key]: value } });

  it("accepts a good entry, including brand icons", () => {
    expect(validateAliases(file(entry))).toEqual([]);
    expect(validateAliases(file({ ...entry, icons: ["thesvg:redis"] }))).toEqual([]);
  });
  it.each([
    file({ ...entry, clouds: [] }),
    file({ ...entry, clouds: ["aws", "aws"] }),
    file({ ...entry, clouds: ["azure"] }),
    file({ ...entry, icons: [] }),
    file({ ...entry, icons: ["nope"] }),
    file({ ...entry, service: "" }),
    file({ ...entry, extra: 1 }),
    file(null),
    file(entry, "Bad Key"),
    file(entry, "s", "azure"),
    { ...file(entry), aws: { s: entry } },
    {},
    null,
  ])("reports a problem for %j", (data) => {
    expect(validateAliases(data).length).toBeGreaterThan(0);
  });
});
