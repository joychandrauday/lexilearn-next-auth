const BANGLA_DIGITS = ['০', '১', '২', '৩', '৪', '৫', '৬', '৭', '৮', '৯'];

/** Convert every Latin digit in a string/number to its Bangla digit. */
export function toBanglaDigits(value: string | number): string {
  return String(value).replace(/[0-9]/g, (d) => BANGLA_DIGITS[Number(d)]);
}

/** Format a number with Bangladesh-style grouping (৫,৩১৮) in Bangla digits. */
export function formatBanglaNumber(value: number): string {
  if (!Number.isFinite(value)) return '';
  return toBanglaDigits(new Intl.NumberFormat('en-IN').format(value));
}
