import { expect, it } from 'vitest';
import { avatarColors, palette, type Palette } from './palette';

const luminance = (hex: string) => {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const contrast = (a: string, b: string) => {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
};

const TEXT: [keyof Palette, keyof Palette][] = [
  ...(['background', 'surface', 'sunken', 'accentSoft'] as const).flatMap((on): [keyof Palette, keyof Palette][] => [['text', on], ['muted', on]]),
  ['accent', 'background'], ['accent', 'surface'], ['accent', 'accentSoft'],
  ['onAccent', 'accent'], ['onGold', 'gold'], ['danger', 'surface'], ['danger', 'background'],
];

for (const mode of ['light', 'dark'] as const)
  it(`${mode} theme is readable`, () => {
    for (const [fg, bg] of TEXT) expect(contrast(palette[mode][fg], palette[mode][bg]), `${fg} on ${bg}`).toBeGreaterThanOrEqual(4.5);
    for (const bg of ['background', 'surface'] as const) expect(contrast(palette[mode].outline, palette[mode][bg])).toBeGreaterThanOrEqual(3);
  });

it('initials are readable on every avatar', () => {
  for (const c of avatarColors) expect(contrast('#FFFFFF', c), c).toBeGreaterThanOrEqual(4.5);
});
