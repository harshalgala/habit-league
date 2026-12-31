/**
 * Cobalt marks what you did. Gold belongs to the league. Misses are never red.
 * Every text pair is checked for WCAG AA contrast in palette.test.ts.
 */
export const palette = {
  light: {
    background: '#F3F4F9',
    surface: '#FFFFFF',
    sunken: '#E7E9F2',
    text: '#12162B',
    muted: '#565D78',
    line: '#DEE1EC',
    outline: '#7A82A0',
    accent: '#2743D9',
    onAccent: '#FFFFFF',
    accentSoft: '#E2E7FF',
    gold: '#FFC42E',
    onGold: '#2A1F00',
    danger: '#B3261E',
  },
  dark: {
    background: '#0D1020',
    surface: '#171B2E',
    sunken: '#232842',
    text: '#F1F3FB',
    muted: '#A8AFCA',
    line: '#2A3050',
    outline: '#7C85AC',
    accent: '#93A6FF',
    onAccent: '#0D1233',
    accentSoft: '#27315F',
    gold: '#FFC42E',
    onGold: '#2A1F00',
    danger: '#FFB4AB',
  },
} as const;

export type Palette = { [K in keyof (typeof palette)['light']]: string };

/** Avatar backgrounds. All carry white initials. */
export const avatarColors = ['#2743D9', '#8A2D8F', '#0B6B5B', '#A63A12', '#1F6391', '#7A4A00', '#5B3BC4', '#9B1F4B'];
