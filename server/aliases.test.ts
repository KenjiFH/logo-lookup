import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import type { Cloud, Icon } from "./providers/types.js";
import { flattenAliases, rankIcons, type AliasFile } from "./search.js";
import { validateAliases } from "./validateAliases.js";

const raw = readFileSync(new URL("./aliases.json", import.meta.url), "utf8");
const aliases = JSON.parse(raw) as AliasFile;
const clouds: readonly string[] = ["aws", "azure", "gcp"];
const groups = Object.entries(aliases);
const entries = [...flattenAliases(aliases)];

// Offline catalog built from the alias targets; it does not prove the ids exist upstream.
const catalog: Icon[] = [...new Set(entries.flatMap(([, e]) => e.icons))].map((id) => {
  const slug = id.slice(id.indexOf(":") + 1);
  const prefix = slug.split("-")[0] ?? "";
  const cloud = clouds.includes(prefix) ? (prefix as Cloud) : undefined;
  return { id, provider: "thesvg", title: slug.replace(/-/g, " "), cloud, license: "test", svgUrl: "" };
});

const ids = (q: string) => rankIcons(q, catalog, aliases).results.map((i) => i.id);

describe("aliases.json schema", () => {
  it("passes the shared validation", () => {
    expect(validateAliases(aliases)).toEqual([]);
  });

  it("has no duplicate keys, in the raw file or across groups", () => {
    const written = [...raw.matchAll(/^ {4}"([^"]+)":/gm)].map((m) => m[1]);
    const parsed = groups.flatMap(([, group]) => Object.keys(group));
    expect(written).toEqual(parsed);
    expect(new Set(written).size).toBe(written.length);
  });

  it.each(groups)("keeps %s keys sorted", (_, group) => {
    const keys = Object.keys(group);
    expect(keys).toEqual([...keys].sort());
  });
});

describe("alias resolution", () => {
  it.each([
    ["aks", "azure-kubernetes-services"],
    ["eks", "aws-amazon-elastic-kubernetes-service"],
    ["gke", "gcp-google-kubernetes-engine"],
    ["s3", "aws-amazon-simple-storage-service"],
    ["gcs", "gcp-cloud-storage"],
    ["cosmos", "azure-azure-cosmos-db"],
    ["sqs", "aws-amazon-simple-queue-service"],
    ["k8s", "kubernetes"],
    ["pg", "postgresql"],
    ["lb", "aws-elastic-load-balancing"],
    ["azure kubernetes", "azure-kubernetes-services"],
    ["k8s azure", "azure-kubernetes-services"],
  ])("ranks the right icon first for %s", (query, slug) => {
    expect(ids(query)[0]).toBe(`thesvg:${slug}`);
  });

  it("returns a load balancer for each cloud for lb", () => {
    expect(ids("lb").slice(0, 3)).toEqual([
      "thesvg:aws-elastic-load-balancing",
      "thesvg:azure-load-balancers",
      "thesvg:gcp-cloud-load-balancing",
    ]);
  });

  it.each(["queue", "object storage", "serverless", "managed kubernetes", "db"])("covers all clouds for %s", (query) => {
    const found = new Set(ids(query).slice(0, 3).map((id) => id.split(/[:-]/)[1]));
    expect(found).toEqual(new Set(clouds));
  });

  it.each(entries)("pins the targets of %s in order, ignoring case", (key, entry) => {
    expect(ids(` ${key.toUpperCase()} `).slice(0, entry.icons.length)).toEqual(entry.icons);
  });
});
