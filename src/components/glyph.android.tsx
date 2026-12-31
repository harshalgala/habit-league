import regular from 'expo-symbols/androidWeights/regular';
import { Text } from 'react-native';
import { GLYPHS } from './glyphs';
import type { GlyphProps } from './glyph';

export const iconFonts = { [regular.name]: regular.font };

/** SymbolView lets its glyph grow with the phone's text size inside a box that doesn't, which cuts icons off for anyone using large text. */
export const Glyph = ({ name, size, color }: GlyphProps) => (
  <Text allowFontScaling={false} style={{ fontFamily: regular.name, fontSize: size, lineHeight: size, width: size, height: size, color }}>
    {String.fromCodePoint(GLYPHS[name.android as keyof typeof GLYPHS])}
  </Text>
);
