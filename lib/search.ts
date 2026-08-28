/**
 * Vietnamese-insensitive search helpers.
 *
 * Both the haystack and the query go through the same normalisation so that a
 * user typing without diacritics ("nguyen") still matches stored text
 * ("Nguyễn"). Normalisation is intentionally cheap: it runs on every keystroke.
 */

// Combining diacritical marks left behind by NFD decomposition.
const COMBINING_MARKS = /[̀-ͯ]/g;

/**
 * Fold a string to a diacritic-free, lowercase, trimmed form.
 *
 * NFD splits most Vietnamese vowels into a base letter plus combining marks,
 * which the regex above strips. "đ"/"Đ" have no decomposition, so they are
 * replaced explicitly.
 */
export function normalizeVi(input: string): string {
  return input
    .normalize("NFD")
    .replace(COMBINING_MARKS, "")
    .replace(/đ/g, "d")
    .replace(/Đ/g, "D")
    .toLowerCase()
    .trim();
}

/**
 * True when the normalised query is contained in any of the given fields.
 * An empty or whitespace-only query matches everything so callers can pass the
 * raw input straight from the search box.
 */
export function matchesQuery(haystack: string[], query: string): boolean {
  const needle = normalizeVi(query);
  if (needle === "") return true;

  return haystack.some((field) => normalizeVi(field).includes(needle));
}
