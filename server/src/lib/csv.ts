export type CsvValue = string | number | boolean | null | undefined | Date;

const FORMULA_PREFIX = /^[\s]*[=+\-@\t\r]/;

/**
 * Prevent spreadsheet formula execution. Text that starts with a formula
 * character gets an apostrophe prefix; the cell is then just text.
 */
export function safeCsvText(value: string): string {
  return FORMULA_PREFIX.test(value) ? `'${value}` : value;
}

export function escapeCsvCell(value: CsvValue): string {
  if (value === null || value === undefined) return '';
  const text =
    value instanceof Date
      ? value.toISOString()
      : typeof value === 'number' || typeof value === 'boolean'
        ? String(value)
        : safeCsvText(value);
  if (/[",\r\n]/.test(text)) {
    return `"${text.replaceAll('"', '""')}"`;
  }
  return text;
}

export function toCsv(headers: string[], rows: CsvValue[][]): string {
  const lines = [
    headers.map(escapeCsvCell).join(','),
    ...rows.map((row) => row.map(escapeCsvCell).join(',')),
  ];
  // A UTF-8 BOM helps Excel read non-ASCII business names correctly.
  return `\uFEFF${lines.join('\r\n')}\r\n`;
}
