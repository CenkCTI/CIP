const numberFormat = new Intl.NumberFormat("en-US", { maximumSignificantDigits: 12 });
export function formatMeasurement(value: number | null): string {
  if (value === null || !Number.isFinite(value)) return "Unavailable";
  return numberFormat.format(value);
}
export function formatUtc(value: string): string {
  const date = new Date(value);
  return Number.isFinite(date.getTime()) ? date.toISOString().replace("T", " ").replace(".000Z", " UTC").replace(/Z$/, " UTC") : "Unknown time";
}
