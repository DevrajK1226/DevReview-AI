const PATTERNS = [
  /-----BEGIN [A-Z ]*PRIVATE KEY-----[\s\S]*?-----END [A-Z ]*PRIVATE KEY-----/g,
  /\b(?:AKIA[0-9A-Z]{16}|AIza[0-9A-Za-z_-]{35}|gh[pousr]_[A-Za-z0-9]{36,}|github_pat_[A-Za-z0-9_]{40,}|sk-[A-Za-z0-9_-]{20,})/g,
  /(?<=mongodb(?:\+srv)?:\/\/[^\s:'"]+:)[^\s@'"]+(?=@)/g,
  /(?<=(?:password|passwd|secret|token|api_?key)\w*["']?\s*[:=]\s*["'])[^"'\n]{6,}(?=["'])/gi,
];

// Best effort only: pattern matching cannot find every secret.
export function redact(code) {
  const lines = new Set();
  let clean = code;
  for (const pattern of PATTERNS) {
    clean = clean.replace(pattern, (match, offset, whole) => {
      lines.add(whole.slice(0, offset).split('\n').length);
      // keep line numbers unchanged
      return '[REDACTED]' + '\n'.repeat(match.split('\n').length - 1);
    });
  }
  return { code: clean, lines: [...lines].sort((a, b) => a - b) };
}
