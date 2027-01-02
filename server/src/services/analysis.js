import { Linter } from 'eslint';

const linter = new Linter();

// rule: [category, severity]. Only these fixed rules ever run.
const RULES = {
  'no-eval': ['security', 'high'],
  'no-implied-eval': ['security', 'high'],
  'no-new-func': ['security', 'high'],
  'no-cond-assign': ['bug', 'medium'],
  'no-dupe-keys': ['bug', 'medium'],
  'no-self-compare': ['bug', 'medium'],
  'no-unreachable': ['bug', 'medium'],
  'no-unsafe-negation': ['bug', 'medium'],
  'use-isnan': ['bug', 'medium'],
  'valid-typeof': ['bug', 'medium'],
  'no-constant-condition': ['maintainability', 'low'],
  'no-unused-vars': ['maintainability', 'low'],
  eqeqeq: ['style', 'low'],
};

// The submitted code is only parsed, never executed. No project config or plugin is loaded.
function verify(code, sourceType) {
  return linter.verify(code, {
    languageOptions: { ecmaVersion: 'latest', sourceType, parserOptions: { ecmaFeatures: { jsx: true } } },
    rules: Object.fromEntries(Object.keys(RULES).map((rule) => [rule, 'error'])),
  }, { allowInlineConfig: false }); // "eslint-disable" comments in submitted code are ignored
}

export function lint(code, language) {
  if (language !== 'javascript') return [];
  let messages = verify(code, 'module');
  if (messages.some((m) => m.fatal)) messages = verify(code, 'script');
  return messages.slice(0, 50).map((m) => {
    const [category, severity] = RULES[m.ruleId] ?? ['bug', 'high'];
    return {
      category, severity, source: 'eslint',
      title: m.ruleId ? `ESLint: ${m.ruleId}` : 'Syntax error',
      explanation: m.message,
      startLine: m.line,
      endLine: Math.max(m.endLine ?? m.line, m.line),
    };
  });
}

const ORDER = ['critical', 'high', 'medium', 'low'];

// An AI finding on the same line and category as a deterministic one is folded into it (once).
export function merge(fixed, ai) {
  const result = fixed.map((issue) => ({ ...issue }));
  const used = new Set();
  for (const item of ai) {
    const match = result.find((r) => !used.has(r) && r.source !== 'ai'
      && r.startLine === item.startLine && r.category === item.category);
    if (!match) {
      result.push(item);
      continue;
    }
    used.add(match);
    match.explanation = `${match.explanation} ${item.explanation}`;
    match.suggestedFix = item.suggestedFix;
    if (ORDER.indexOf(item.severity) < ORDER.indexOf(match.severity)) match.severity = item.severity;
  }
  return result.sort((a, b) => ORDER.indexOf(a.severity) - ORDER.indexOf(b.severity) || a.startLine - b.startLine);
}
