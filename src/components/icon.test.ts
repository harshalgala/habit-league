import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { expect, it } from 'vitest';
import { GLYPHS } from './glyphs';

it('every icon points at the right glyph in the font', () => {
  const font = JSON.parse(readFileSync(createRequire(import.meta.url).resolve('expo-symbols').replace(/index\.js$/, 'android/symbols.json'), 'utf8'));
  for (const [name, code] of Object.entries(GLYPHS)) expect(code, name).toBe(font[name]);
});

/** The characters a TrueType font can draw, from its format 4 table. */
function charactersIn(font: Buffer) {
  const tables = font.readUInt16BE(4);
  let cmap = 0;
  for (let i = 0; i < tables; i++) if (font.toString('latin1', 12 + i * 16, 16 + i * 16) === 'cmap') cmap = font.readUInt32BE(20 + i * 16);
  const found = new Set<number>();
  for (let i = 0; i < font.readUInt16BE(cmap + 2); i++) {
    const at = cmap + font.readUInt32BE(cmap + 8 + i * 8);
    if (font.readUInt16BE(at) !== 4) continue;
    const size = font.readUInt16BE(at + 6);
    for (let s = 0; s < size; s += 2) {
      const [end, start] = [font.readUInt16BE(at + 14 + s), font.readUInt16BE(at + 16 + size + s)];
      for (let c = start; c <= end && c < 0xffff; c++) found.add(c);
    }
  }
  return found;
}

it('the website\'s small icon font has every icon', () => {
  const found = charactersIn(readFileSync(new URL('../../assets/web-icons.ttf', import.meta.url)));
  for (const [name, code] of Object.entries(GLYPHS)) expect(found.has(code), `${name}: run scripts/icon-font.mjs`).toBe(true);
});
