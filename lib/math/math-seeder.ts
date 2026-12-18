import { connectDb } from '../db';
import MathProblem from '../models/MathProblem';
import MathFormulaVault from '../models/MathFormulaVault';
import { PROBLEMS, FORMULA_VAULTS } from './math-data';

export const INITIAL_MATH_PROBLEMS = PROBLEMS;
export const INITIAL_FORMULA_VAULTS = FORMULA_VAULTS;

let mathSanitizedThisBoot = false;

export async function sanitizeCorruptedMathRecords(): Promise<string[]> {
  if (mathSanitizedThisBoot) return [];
  mathSanitizedThisBoot = true;

  const fixedIds: string[] = [];
  const existing = await MathProblem.find({
    $or: [
      { question: { $regex: '\\$\\d' } },
      { shortcutSolution: { $regex: '\\$\\d' } },
      { detailedSolution: { $regex: '\\$\\d' } },
      { options: '১০ জন অতিরিক্ত' },
    ],
  });

  for (const doc of existing) {
    const clean = INITIAL_MATH_PROBLEMS.find(
      (p) =>
        p.stream === doc.stream &&
        p.topic === doc.topic &&
        (p.subtopic || '') === (doc.subtopic || '')
    );
    if (clean) {
      doc.question = clean.question;
      doc.options = clean.options;
      doc.correctAnswer = clean.correctAnswer;
      doc.shortcutSolution = clean.shortcutSolution || '';
      doc.detailedSolution = clean.detailedSolution;
      await doc.save();
      fixedIds.push(doc._id.toString());
    }
  }

  if (fixedIds.length > 0) {
    console.log(`[MathSeeder] Sanitized ${fixedIds.length} math records:`, fixedIds);
  }
  return fixedIds;
}

export async function seedMathIfEmpty() {
  await connectDb();
  const count = await MathProblem.countDocuments();
  if (count === 0) {
    console.log('[MathSeeder] Seeding initial math problems...');
    await MathProblem.insertMany(INITIAL_MATH_PROBLEMS);
    console.log(`[MathSeeder] Seeded ${INITIAL_MATH_PROBLEMS.length} math problems successfully.`);
  } else {
    await sanitizeCorruptedMathRecords();
  }

  const formulaCount = await MathFormulaVault.countDocuments();
  if (formulaCount === 0) {
    console.log('[MathSeeder] Seeding math formula vaults...');
    await MathFormulaVault.insertMany(INITIAL_FORMULA_VAULTS);
    console.log(`[MathSeeder] Seeded ${INITIAL_FORMULA_VAULTS.length} formula vaults.`);
  }
}
