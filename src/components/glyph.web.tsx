import { Text } from 'react-native';
import { GLYPHS } from './glyphs';
import type { GlyphProps } from './glyph';

/** Google's Material Symbols (Apache 2.0) cut down to the icons in glyphs.ts: 8 kB instead of 1 MB. scripts/icon-font.mjs makes it. */
export const iconFonts = { HabitIcons: require('../../assets/web-icons.ttf') };

export const Glyph = ({ name, size, color }: GlyphProps) => (
  <Text style={{ fontFamily: 'HabitIcons', fontSize: size, lineHeight: size, width: size, height: size, color }}>
    {String.fromCodePoint(GLYPHS[name.web as keyof typeof GLYPHS])}
  </Text>
);
