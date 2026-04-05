/**
 * Remove Vietnamese diacritics from a string.
 * Uses Unicode NFD normalization then strips combining marks,
 * plus manual replacements for đ/Đ.
 */
export function removeVietnameseDiacritics(str: string): string {
  return str
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .replace(/Đ/g, "D");
}
