/** Instant table search: every word typed must appear somewhere in the row's searchable text. */
export function matchesSearch(fields: ReadonlyArray<string | number | null | undefined>, query: string): boolean {
  const terms = query.trim().toLowerCase().split(/\s+/).filter(Boolean);
  if (terms.length === 0) return true;
  const haystack = fields
    .filter((field) => field !== null && field !== undefined)
    .map(String)
    .join("\n")
    .toLowerCase();
  return terms.every((term) => haystack.includes(term));
}
