// Shared contract between server and web. Change only with both sides in mind.

export type Cloud = "aws" | "azure" | "gcp";
export type ProviderId = "thesvg" | "iconify";

export interface Icon {
  /** "<provider>:<slug>", split at the first colon. Iconify slugs are "<prefix>:<name>". */
  id: string;
  provider: ProviderId;
  title: string;
  cloud?: Cloud;
  license: string;
  /** Path on our server that returns the SVG bytes, e.g. /api/icon/thesvg/<slug>.svg */
  svgUrl: string;
  /** Extra search terms from the upstream index. */
  keywords?: string[];
}

export interface Provider {
  id: ProviderId;
  /** Candidate icons for a query. Ranking happens in search.ts. */
  search(query: string): Promise<Icon[]>;
  /** Upstream SVG bytes, unchanged. null if the icon does not exist. */
  getSvg(slug: string): Promise<Uint8Array | null>;
}

/** Response of GET /api/search?q= */
export interface SearchResponse {
  query: string;
  results: Icon[];
  /** How many leading results are alias targets, to highlight. */
  bestCount: number;
  /** Alias keys to try when there are no good results. */
  suggestions: string[];
  /** Human-readable upstream problems; results may be partial. */
  warnings: string[];
}
