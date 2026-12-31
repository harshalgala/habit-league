import { SymbolView, type SymbolViewProps } from 'expo-symbols';

export type GlyphNames = Exclude<SymbolViewProps['name'], string>;
export type GlyphProps = { name: GlyphNames; size: number; color: string };

/** Only Android draws icons with a font. */
export const iconFonts = {};

export const Glyph = ({ name, size, color }: GlyphProps) => <SymbolView name={name} size={size} tintColor={color} style={{ width: size, height: size }} />;
