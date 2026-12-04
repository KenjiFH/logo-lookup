import { normalize } from "./search.js";

const GROUPS = ["aws", "azure", "gcp", "multi"];
const CLOUDS = ["aws", "azure", "gcp"];
const ICON_ID = /^(thesvg:[a-z0-9-]+|iconify:(logos|devicon):[a-z0-9-]+)$/;

const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);
const isList = (value: unknown): value is string[] =>
  Array.isArray(value) && value.length > 0 && value.every((item) => typeof item === "string");
const isUnique = (list: string[]) => new Set(list).size === list.length;

function entryProblems(group: string, entry: unknown): string[] {
  if (!isObject(entry)) return ["is not an object"];
  const problems: string[] = [];
  const { service, clouds, icons, ...extra } = entry;
  if (Object.keys(extra).length) problems.push(`has unexpected fields: ${Object.keys(extra).join(", ")}`);
  if (typeof service !== "string" || !service.trim()) problems.push("needs a service name");
  if (!isList(clouds) || !isUnique(clouds) || !clouds.every((c) => CLOUDS.includes(c)))
    problems.push("needs unique clouds out of aws, azure, gcp");
  else if (group !== "multi" && clouds.join() !== group) problems.push(`may only list the ${group} cloud`);
  if (!isList(icons) || !isUnique(icons)) return [...problems, "needs a list of unique icons"];
  for (const id of icons) {
    if (!ICON_ID.test(id)) problems.push(`has a malformed icon id: ${id}`);
    // Brand icons have no cloud prefix and are exempt.
    const cloud = /^thesvg:(aws|azure|gcp)-/.exec(id)?.[1];
    if (cloud && isList(clouds) && !clouds.includes(cloud)) problems.push(`lists ${id} but not the ${cloud} cloud`);
  }
  return problems;
}

/** Every rule aliases.json must follow. An empty list means it is valid. */
export function validateAliases(data: unknown): string[] {
  if (!isObject(data) || Object.keys(data).join() !== GROUPS.join()) return [`needs exactly the groups ${GROUPS.join(", ")}`];
  const problems: string[] = [];
  const seen = new Set<string>();
  for (const [group, entries] of Object.entries(data)) {
    if (!isObject(entries)) {
      problems.push(`group ${group} is not an object`);
      continue;
    }
    for (const [key, entry] of Object.entries(entries)) {
      if (seen.has(key)) problems.push(`"${key}" appears more than once`);
      seen.add(key);
      if (key !== normalize(key)) problems.push(`"${key}" is not normalized`);
      problems.push(...entryProblems(group, entry).map((problem) => `"${key}" ${problem}`));
    }
  }
  return problems;
}
