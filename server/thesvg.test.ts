import { afterEach, expect, it, vi } from "vitest";
import { thesvg } from "./providers/thesvg.js";

afterEach(() => vi.unstubAllGlobals());

it("leaves flags and auth badges out of the catalog", async () => {
  const entry = (slug: string, collection: string) => ({
    slug,
    title: slug,
    license: "test",
    collection,
    variants: { default: `/icons/${slug}/default.svg` },
  });
  const index = [entry("flag-mn", "flags"), entry("mongodb-badge", "auth-badges"), entry("mongodb", "brands")];
  vi.stubGlobal("fetch", async () => Response.json(index));
  expect((await thesvg.search("mongo")).map((i) => i.id)).toEqual(["thesvg:mongodb"]);
});
