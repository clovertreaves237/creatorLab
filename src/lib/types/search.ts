export type SourceType = "news" | "blogs" | "documentaries" | "newsletters";

/** Search period (owner 2026-12-29: a filter, not a fixed 7 days). Days back from now. */
export const SEARCH_PERIODS = [1, 3, 7, 14, 30] as const;
export type SearchPeriod = (typeof SEARCH_PERIODS)[number];
export const DEFAULT_PERIOD: SearchPeriod = 7;
export const isSearchPeriod = (v: unknown): v is SearchPeriod => SEARCH_PERIODS.includes(Number(v) as SearchPeriod);

export interface SearchResultItem {
  id: string;
  title: string;
  sourceName: string;
  sourceType: SourceType;
  publishDate: string; // real publish date (ISO), within the chosen period
  relativeTime: string; // e.g. "2 days ago"
  snippet: string; // Short snippet only (FR-27)
  url: string; // Original link (FR-24)
}

export interface SourceGroup {
  sourceName: string;
  sourceType: SourceType;
  count: number;
  items: SearchResultItem[];
}

export interface SearchApiResponse {
  query: string;
  nicheId?: string;
  filterType: "all" | SourceType;
  totalResults: number; // max 10 (FR-22)
  groups: SourceGroup[];
  results: SearchResultItem[]; // Flat list ordered most recent first (FR-22)
}
