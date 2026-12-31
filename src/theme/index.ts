import { useColorScheme, type TextStyle } from 'react-native';
import { useHabits } from '@/data/habits';
import { palette, type Palette } from './palette';

export { avatarColors, type Palette } from './palette';

export const spacing = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32 } as const;
export const radius = { sm: 8, md: 14, lg: 20, full: 999 } as const;
/** The smallest comfortable touch target. */
export const TOUCH = 48;

export const fonts = { display: 'BarlowCondensed_600SemiBold' } as const;

export const type = {
  score: { fontFamily: fonts.display, fontSize: 52, lineHeight: 56, fontVariant: ['tabular-nums'] },
  number: { fontFamily: fonts.display, fontSize: 30, lineHeight: 34, fontVariant: ['tabular-nums'] },
  title: { fontFamily: fonts.display, fontSize: 24, lineHeight: 29 },
  heading: { fontSize: 17, lineHeight: 23, fontWeight: '600' },
  body: { fontSize: 16, lineHeight: 23 },
  small: { fontSize: 14, lineHeight: 20 },
  label: { fontSize: 14, lineHeight: 20, fontWeight: '600' },
} as const satisfies Record<string, TextStyle>;

export function useMode(): 'light' | 'dark' {
  const chosen = useHabits((s) => s.settings.theme);
  const system = useColorScheme();
  return (chosen === 'system' ? system : chosen) === 'dark' ? 'dark' : 'light';
}

export const useColors = (): Palette => palette[useMode()];
