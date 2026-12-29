export const MAX_CODE_LENGTH = 50000;

export const LANGUAGES = {
  javascript: ['js', 'jsx', 'mjs', 'cjs'],
  typescript: ['ts', 'tsx'],
  python: ['py'],
  java: ['java'],
  cpp: ['cpp', 'cc', 'h', 'hpp'],
};

export function languageFor(filename) {
  const extension = filename.split('.').pop().toLowerCase();
  return Object.keys(LANGUAGES).find((key) => LANGUAGES[key].includes(extension)) ?? null;
}

export async function readSourceFile(file) {
  const language = languageFor(file.name);
  if (!language) throw new Error('Unsupported file type');
  // A character is at most 4 bytes, so skip reading files that cannot fit.
  if (file.size > MAX_CODE_LENGTH * 4) throw new Error('File is too large');
  const code = await file.text();
  if (code.includes('\0')) throw new Error('This looks like a binary file');
  if (code.length > MAX_CODE_LENGTH) throw new Error('File is too large');
  if (!code.trim()) throw new Error('File is empty');
  return { code, language };
}
