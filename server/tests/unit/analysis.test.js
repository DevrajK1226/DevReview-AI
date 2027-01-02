import { describe, expect, it } from 'vitest';
import { lint, merge } from '../../src/services/analysis.js';
import { redact } from '../../src/services/redact.js';

const titles = (code) => lint(code, 'javascript').map((i) => i.title);

describe('static analysis', () => {
  it('reports planted problems even when the code tries to disable rules', () => {
    const code = '/* eslint-disable */\nconst x = input;\nif (x == NaN) eval(x);';
    expect(titles(code)).toEqual(expect.arrayContaining(['ESLint: use-isnan', 'ESLint: eqeqeq', 'ESLint: no-eval']));
  });

  it('reports syntax errors and skips other languages', () => {
    expect(titles('function (')).toEqual(['Syntax error']);
    expect(lint('def f(:', 'python')).toEqual([]);
  });

  it('folds a matching AI finding into the ESLint one', () => {
    const fixed = lint('eval(a);', 'javascript');
    const ai = { category: 'security', severity: 'critical', startLine: 1, explanation: 'why', suggestedFix: 'fix', source: 'ai' };
    const result = merge(fixed, [ai, { ...ai, category: 'bug' }]);
    expect(result).toHaveLength(2);
    expect(result.find((i) => i.source === 'eslint')).toMatchObject({ severity: 'critical', suggestedFix: 'fix' });
  });
});

// Fake secrets are assembled at run time so that none appear in the repository.
describe('secret scanner', () => {
  it.each([
    ['AWS key', `AKIA${'A'.repeat(16)}`],
    ['Google key', `AIza${'b'.repeat(35)}`],
    ['GitHub token', `ghp_${'c'.repeat(36)}`],
    ['fine-grained token', `github_pat_${'d'.repeat(60)}`],
    ['private key', ['-----BEGIN PRIVATE KEY-----', 'abc', '-----END PRIVATE KEY-----'].join('\n')],
  ])('redacts a %s and keeps line numbers', (name, secret) => {
    const code = `first();\nconst v = \`${secret}\`;\nlast();`;
    const result = redact(code);
    expect(result.code).not.toContain(secret);
    expect(result.code.split('\n')).toHaveLength(code.split('\n').length);
    expect(result.lines).toEqual([2]);
  });

  it('redacts database passwords and leaves ordinary code alone', () => {
    expect(redact('mongodb+srv://user:hunter2pass@host/db').code).not.toContain('hunter2pass');
    const plain = 'const token = getToken();';
    expect(redact(plain)).toEqual({ code: plain, lines: [] });
  });
});
