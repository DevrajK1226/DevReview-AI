import { z } from 'zod';

export const resultSchema = z.object({
  summary: z.string(),
  issues: z.array(z.object({
    category: z.enum(['bug', 'security', 'performance', 'maintainability', 'style']),
    severity: z.enum(['critical', 'high', 'medium', 'low']),
    startLine: z.int(),
    endLine: z.int(),
    title: z.string().min(1),
    explanation: z.string(),
    suggestedFix: z.string(),
  })).max(30),
  complexity: z.object({ time: z.string(), space: z.string() }),
  suggestedCode: z.string(),
});

const WEIGHTS = { critical: 15, high: 8, medium: 4, low: 1 };
export const score = (issues) => Math.max(0, 100 - issues.reduce((sum, i) => sum + WEIGHTS[i.severity], 0));

export function parseResult(text, lineCount) {
  const result = resultSchema.parse(JSON.parse(text));
  const seen = new Set();
  result.issues = result.issues
    // drop findings that point outside the file, clip ranges that run past it
    .filter((i) => i.startLine >= 1 && i.startLine <= lineCount)
    .map((i) => ({ ...i, endLine: Math.min(Math.max(i.endLine, i.startLine), lineCount) }))
    .filter((i) => {
      const key = `${i.category}:${i.startLine}:${i.title.toLowerCase()}`;
      return seen.has(key) ? false : seen.add(key);
    });
  return result;
}
