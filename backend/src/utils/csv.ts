/**
 * Builds a UTF-8 BOM CSV string from a 2D array of values.
 * BOM ensures Excel opens the file without encoding issues.
 */
export function buildCSV(rows: (string | number | null | undefined)[][]): string {
  const BOM = '﻿';
  const escape = (v: string | number | null | undefined): string => {
    if (v == null) return '';
    const s = String(v);
    if (s.includes(',') || s.includes('"') || s.includes('\n')) {
      return `"${s.replace(/"/g, '""')}"`;
    }
    return s;
  };
  const lines = rows.map(row => row.map(escape).join(','));
  return BOM + lines.join('\r\n');
}
