/** A size in bytes in words of the reader's language: "800 byte", "2 kB", "1.5 MB" (decimal units, as file managers show them). */
export function formatBytes(bytes: number, locale: string): string {
  const [unit, divisor] = bytes < 1000 ? (['byte', 1] as const) : bytes < 1_000_000 ? (['kilobyte', 1000] as const) : (['megabyte', 1_000_000] as const);
  return new Intl.NumberFormat(locale, { style: 'unit', unit, unitDisplay: 'short', maximumFractionDigits: 1 }).format(bytes / divisor);
}
