import { connectDb } from '../db';
import MathProblem from '../models/MathProblem';
import MathFormulaVault from '../models/MathFormulaVault';
import { PROBLEMS, FORMULA_VAULTS } from './math-data';

export const INITIAL_MATH_PROBLEMS = PROBLEMS;
export const INITIAL_FORMULA_VAULTS = FORMULA_VAULTS;

let mathSanitizedThisBoot = false;
let mathSeedChecked = false;

function sanitizeCurrencyText(value: unknown): string {
  return String(value || '').replace(/\$([0-9০-৯][0-9০-৯,.]*)/g, '৳$1');
}

export async function sanitizeCorruptedMathRecords(): Promise<string[]> {
  if (mathSanitizedThisBoot) return [];
  mathSanitizedThisBoot = true;

  const fixedIds: string[] = [];
  const existing = await MathProblem.find({
    $or: [
      { question: { $regex: '\\$[0-9০-৯]' } },
      { shortcutSolution: { $regex: '\\$[0-9০-৯]' } },
      { detailedSolution: { $regex: '\\$[0-9০-৯]' } },
      { options: { $regex: '\\$[0-9০-৯]' } },
      { options: '১০ জন অতিরিক্ত' },
    ],
  });

  for (const doc of existing) {
    // Sanitize the document's own text instead of overwriting it with seed
    // values - admin edits must survive every boot.
    doc.question = sanitizeCurrencyText(doc.question);
    doc.shortcutSolution = sanitizeCurrencyText(doc.shortcutSolution || '');
    doc.detailedSolution = sanitizeCurrencyText(doc.detailedSolution);

    const clean = INITIAL_MATH_PROBLEMS.find(
      (p) =>
        p.stream === doc.stream &&
        p.topic === doc.topic &&
        (p.subtopic || '') === (doc.subtopic || '')
    );
    doc.options = (doc.options || []).map((opt: string, idx: number) =>
      opt === '১০ জন অতিরিক্ত' ? clean?.options[idx] || opt : sanitizeCurrencyText(opt)
    );

    await doc.save();
    fixedIds.push(doc._id.toString());
  }

  if (fixedIds.length > 0) {
    console.log(`[MathSeeder] Sanitized ${fixedIds.length} math records:`, fixedIds);
  }
  return fixedIds;
}

export async function seedMathIfEmpty() {
  if (mathSeedChecked) return;
  await connectDb();
  const [count, formulaCount] = await Promise.all([
    MathProblem.countDocuments(),
    MathFormulaVault.countDocuments(),
  ]);
  if (count === 0) {
    console.log('[MathSeeder] Seeding initial math problems...');
    await MathProblem.insertMany(INITIAL_MATH_PROBLEMS);
    console.log(`[MathSeeder] Seeded ${INITIAL_MATH_PROBLEMS.length} math problems successfully.`);
  } else {
    await sanitizeCorruptedMathRecords();
  }

  if (formulaCount === 0) {
    console.log('[MathSeeder] Seeding math formula vaults...');
    await MathFormulaVault.insertMany(INITIAL_FORMULA_VAULTS);
    console.log(`[MathSeeder] Seeded ${INITIAL_FORMULA_VAULTS.length} formula vaults.`);
  }
  mathSeedChecked = true;
}
