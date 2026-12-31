import { BarlowCondensed_600SemiBold } from '@expo-google-fonts/barlow-condensed/600SemiBold';
import { useFonts } from 'expo-font';
import { DarkTheme, DefaultTheme, Stack, ThemeProvider } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { Dialogs } from '@/components/ask';
import { iconFonts } from '@/components/glyph';
import { headerOptions } from '@/components/header';
import { KeyboardProvider } from '@/components/scroll-area';
import { sheetOptions } from '@/components/sheet';
import { startEffects } from '@/data/effects';
import { useHabits } from '@/data/habits';
import { useReminderTaps } from '@/data/reminder-taps';
import { startWorker } from '@/data/worker';
import { useColors, useMode } from '@/theme';
import { useWindowTheme } from '@/theme/window';

SplashScreen.preventAutoHideAsync();

export const unstable_settings = { initialRouteName: '(tabs)' };

export default function RootLayout() {
  const [loaded, fontError] = useFonts({ BarlowCondensed_600SemiBold, ...iconFonts });
  const ready = loaded || !!fontError;
  const colors = useColors();
  const mode = useMode();

  useEffect(startEffects, []);
  useEffect(startWorker, []);
  useEffect(() => {
    if (ready) SplashScreen.hide();
  }, [ready]);
  useWindowTheme(useHabits((s) => s.settings.theme), colors.background);
  useReminderTaps(ready);

  if (!ready) return null;
  const base = mode === 'dark' ? DarkTheme : DefaultTheme;
  const theme = {
    ...base,
    colors: { ...base.colors, primary: colors.accent, background: colors.background, card: colors.background, text: colors.text, border: colors.line, notification: colors.gold },
  };
  const sheet = { ...sheetOptions, contentStyle: { backgroundColor: process.env.EXPO_OS === 'web' ? 'transparent' : colors.background } };

  return (
    <KeyboardProvider>
      <ThemeProvider value={theme}>
        <StatusBar style={mode === 'dark' ? 'light' : 'dark'} />
        <Stack screenOptions={headerOptions(24)}>
          <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
          <Stack.Screen name="habit-form" options={{ title: '' }} />
          <Stack.Screen name="habit/[id]" options={{ title: '' }} />
          <Stack.Screen name="settings" options={{ title: 'Settings' }} />
          <Stack.Screen name="how-it-works" options={{ title: 'How scores work' }} />
          <Stack.Screen name="sign-in" options={{ title: '' }} />
          <Stack.Screen name="add-friend" options={{ title: 'Add a friend' }} />
          <Stack.Screen name="new-group" options={{ title: 'Groups' }} />
          <Stack.Screen name="group/[id]" options={{ title: '' }} />
          <Stack.Screen name="log" options={sheet} />
          <Stack.Screen name="person" options={sheet} />
        </Stack>
        <Dialogs />
      </ThemeProvider>
    </KeyboardProvider>
  );
}
