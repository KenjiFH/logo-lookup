import { describe, expect, it } from "vitest";
import type { Cloud, Icon } from "./providers/types.js";
import { rankIcons, type AliasFile } from "./search.js";

function icon(slug: string, title: string, cloud?: Cloud): Icon {
  const id = `thesvg:${slug}`;
  return { id, provider: "thesvg", title, cloud, license: "test", svgUrl: `/api/icon/thesvg/${slug}.svg` };
}

const catalog = [
  icon("aws-res-amazon-simple-storage-service-bucket", "Bucket", "aws"),
  icon("aws-amazon-simple-storage-service", "Amazon Simple Storage Service", "aws"),
  icon("azure-load-balancers", "Load Balancers", "azure"),
  icon("redis", "Redis"),
];

const aliases: AliasFile = {
  aws: { s3: { service: "Amazon S3", clouds: ["aws"], icons: ["thesvg:aws-amazon-simple-storage-service"] } },
  azure: {},
  gcp: {},
  multi: {},
};

const ids = (q: string) => rankIcons(q, catalog, aliases).results.map((i) => i.id);

describe("rankIcons", () => {
  it("puts the alias target first, ignoring case and spaces", () => {
    expect(ids("  S3 ")[0]).toBe("thesvg:aws-amazon-simple-storage-service");
  });
  it("ranks service icons above sub-resource icons", () => {
    expect(ids("simple storage")[0]).toBe("thesvg:aws-amazon-simple-storage-service");
  });
  it("matches titles and typos", () => {
    expect(ids("load balancer")[0]).toBe("thesvg:azure-load-balancers");
    expect(ids("rdeis")[0]).toBe("thesvg:redis");
  });
  it("ranks a name match above a keyword match, and thesvg above Iconify on ties", () => {
    const iconify: Icon = { ...icon("x", "terraform"), id: "iconify:devicon:terraform", provider: "iconify" };
    const found = rankIcons(
      "terraform",
      [{ ...icon("opentofu", "OpenTofu"), keywords: ["Terraform"] }, iconify, icon("terraform", "terraform")],
      aliases,
    ).results.map((i) => i.id);
    expect(found).toEqual(["thesvg:terraform", "iconify:devicon:terraform", "thesvg:opentofu"]);
  });
  it("never suggests the query itself", () => {
    expect(rankIcons("s3", [], aliases).suggestions).not.toContain("s3");
  });
  it("suggests aliases on a miss", () => {
    expect(rankIcons("s33", catalog, aliases).suggestions).toContain("s3");
  });
  it("returns nothing for an empty query", () => {
    expect(ids("   ")).toEqual([]);
  });
});
