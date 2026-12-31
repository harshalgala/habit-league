import { fonts } from '@/theme';

type Options = { header?: undefined };

/** Phones use their own header. On the web it lines up with the column of text below it. */
export const headerOptions = (size: number) =>
  ({ headerShadowVisible: false, headerTitleStyle: { fontFamily: fonts.display, fontSize: size }, headerBackButtonDisplayMode: 'minimal' }) as const satisfies object as Options;
