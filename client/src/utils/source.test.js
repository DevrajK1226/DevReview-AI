import { describe, expect, it } from 'vitest';
import { MAX_CODE_LENGTH, readSourceFile } from './source.js';

const file = (name, text) => new File([text], name);

describe('readSourceFile', () => {
  it('reads code and detects the language', async () => {
    expect(await readSourceFile(file('App.JSX', 'const a = 1;'))).toEqual({
      code: 'const a = 1;', language: 'javascript',
    });
  });

  it.each([
    ['photo.png', 'x', 'Unsupported'],
    ['big.js', 'a'.repeat(MAX_CODE_LENGTH + 1), 'too large'],
    ['empty.py', '  ', 'empty'],
    ['bin.js', 'a\0b', 'binary'],
  ])('rejects %s', async (name, text, message) => {
    await expect(readSourceFile(file(name, text))).rejects.toThrow(message);
  });
});
