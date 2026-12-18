export interface PaperIdentity {
  slug: string;
  exam: string;
  year: number | null;
  category: string | null;
}

/**
 * Create a deterministic URL-safe slug for a verified previous-year exam paper.
 * Example: ("36th BCS Preliminary", 2016) -> "36th-bcs-preliminary-2016"
 */
export function buildPaperSlug(exam: string, year?: number | null): string {
  const base = (exam || '')
    .toLowerCase()
    .replace(/['’"]/g, '')
    .replace(/[^a-z0-9\u0980-\u09ff]+/g, '-')
    .replace(/^-+|-+$/g, '');
  if (!base) return year ? `paper-${year}` : 'paper';
  if (year && !base.endsWith(`-${year}`)) {
    return `${base}-${year}`;
  }
  return base;
}

export function formatPaperTitleBn(exam: string, year?: number | null): string {
  const cleanExam = (exam || '').trim();
  if (!cleanExam) return year ? `বিগত বছরের প্রশ্নপত্র (${year})` : 'বিগত বছরের প্রশ্নপত্র';
  if (year && !cleanExam.includes(String(year))) {
    return `${cleanExam} (${year})`;
  }
  return cleanExam;
}
