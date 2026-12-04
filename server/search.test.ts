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

describe("relevance", () => {
  const table: AliasFile = {
    ...aliases,
    multi: {
      lb: { service: "Load balancer", clouds: ["aws", "azure"], icons: ["thesvg:aws-elb", "thesvg:azure-load-balancers"] },
    },
  };
  const lbs = [icon("aws-elb", "Elastic Load Balancing", "aws"), icon("azure-load-balancers", "Load Balancers", "azure")];
  const run = (q: string, icons: Icon[]) => rankIcons(q, icons, table);
  const found = (q: string, icons: Icon[]) => run(q, icons).results.map((i) => i.id);

  it("keeps only strong matches beside an alias hit and counts the targets", () => {
    const ranked = run("lb", [...lbs, icon("lbry", "LBRY"), icon("my-lbx", "My lbx"), icon("bulb", "Bulb")]);
    expect(ranked.results.map((i) => i.id)).toEqual(["thesvg:aws-elb", "thesvg:azure-load-balancers", "thesvg:lbry"]);
    expect(ranked.bestCount).toBe(2);
  });
  it("cuts substring matches when a solid one exists, and keeps them otherwise", () => {
    expect(found("node", [icon("nodejs", "Node.js"), icon("linode", "Linode")])).toEqual(["thesvg:nodejs"]);
    expect(found("node", [icon("linode", "Linode")])).toEqual(["thesvg:linode"]);
  });
  it("limits a cloud-prefixed alias to that cloud and ignores filler words", () => {
    expect(found("azure lb", lbs)).toEqual(["thesvg:azure-load-balancers"]);
    expect(found("lb icon", lbs)).toEqual(["thesvg:aws-elb", "thesvg:azure-load-balancers"]);
    expect(found("redis logo", [icon("redis", "Redis")])).toEqual(["thesvg:redis"]);
  });
  it("keeps AWS sub-resource icons below a weaker service match", () => {
    const icons = [icon("aws-res-gateway-x", "Gateway X", "aws"), icon("azure-app-gateway", "App Gateway", "azure")];
    expect(found("gateway", icons)).toEqual(["thesvg:azure-app-gateway", "thesvg:aws-res-gateway-x"]);
  });
  it("orders a tier by alias target, then Azure and AWS, then GCP, then the rest", () => {
    const icons = [
      icon("queue", "Queue x"),
      icon("gcp-queue", "Queue x", "gcp"),
      icon("azure-queue", "Queue x", "azure"),
      icon("aws-elb", "Queue x", "aws"),
    ];
    expect(found("que", icons)).toEqual(["thesvg:aws-elb", "thesvg:azure-queue", "thesvg:gcp-queue", "thesvg:queue"]);
  });
});

describe("company words", () => {
  const entry = (cloud: Cloud, ...icons: string[]) => ({ service: "S", clouds: [cloud], icons });
  const table: AliasFile = {
    aws: { s3: entry("aws", "thesvg:aws-s3") },
    azure: { fabric: entry("azure", "thesvg:microsoft-fabric") },
    gcp: { "google cloud storage": entry("gcp", "thesvg:gcp-storage") },
    multi: {},
  };
  const icons = [
    icon("aws-s3", "S3", "aws"),
    icon("fabric", "Fabric"),
    icon("microsoft-fabric", "Microsoft Fabric"),
    icon("microsoft", "Microsoft"),
    icon("azure-sentinel", "Azure Sentinel", "azure"),
    icon("gcp-storage", "Storage", "gcp"),
  ];
  const run = (q: string) => rankIcons(q, icons, table);

  it.each([
    ["msft fabric", "microsoft-fabric"],
    ["ms fabric", "microsoft-fabric"],
    ["microsoft fabric", "microsoft-fabric"],
    ["amzn s3", "aws-s3"],
    ["amazon s3", "aws-s3"],
    ["google cloud storage", "gcp-storage"],
    ["msft", "microsoft"],
    ["msft sentinel", "azure-sentinel"],
  ])("puts the right icon first for %s", (query, slug) => {
    expect(run(query).results[0]?.id).toBe(`thesvg:${slug}`);
  });
  it("does not apply an alias from another cloud", () => {
    expect(run("aws fabric").bestCount).toBe(0);
  });
});
