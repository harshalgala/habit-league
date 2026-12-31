import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { expect, it } from 'vitest';
import { GLYPHS } from './glyphs';

it('every icon points at the right glyph in the font', () => {
  const font = JSON.parse(readFileSync(createRequire(import.meta.url).resolve('expo-symbols').replace(/index\.js$/, 'android/symbols.json'), 'utf8'));
  for (const [name, code] of Object.entries(GLYPHS)) expect(code, name).toBe(font[name]);
});
