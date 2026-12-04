import { expect, it } from "vitest";
import type { SearchResponse } from "../../server/providers/types";
import { recall, remember } from "./searchCache.js";

const response = (query: string, warnings: string[] = []): SearchResponse => ({
  query,
  results: [],
  suggestions: [],
  warnings,
  bestCount: 0,
});

it("keeps complete responses, skips partial ones and drops the oldest", () => {
  remember("partial", response("partial", ["down"]));
  expect(recall("partial")).toBeUndefined();
  for (let i = 0; i <= 50; i++) remember(`q${i}`, response(`q${i}`));
  expect(recall("q0")).toBeUndefined();
  expect(recall("q50")?.query).toBe("q50");
});
