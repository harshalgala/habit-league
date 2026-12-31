import { BarlowCondensed_600SemiBold } from '@expo-google-fonts/barlow-condensed/600SemiBold';
import { useFonts } from 'expo-font';
import * as Notifications from 'expo-notifications';
import { DarkTheme, DefaultTheme, router, Stack, ThemeProvider } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import * as SystemUI from 'expo-system-ui';
import { useEffect } from 'react';
import { Appearance } from 'react-native';
import { KeyboardProvider } from 'react-native-keyboard-controller';
import { iconFonts } from '@/components/glyph';
import { startEffects } from '@/data/effects';
import { useHabits } from '@/data/habits';
import { ACTIONS, clearShown } from '@/data/notifications';
import { fonts, useColors, useMode } from '@/theme';

SplashScreen.preventAutoHideAsync();

export const unstable_settings = { initialRouteName: '(tabs)' };

/** Acts on a tapped reminder, or on one of its buttons. */
function useReminderTaps(ready: boolean) {
  const response = Notifications.useLastNotificationResponse();
  useEffect(() => {
    if (!ready || !response) return;
    Notifications.clearLastNotificationResponse();
    const { habitId, date } = (response.notification.request.content.data ?? {}) as { habitId?: string; date?: string };
    const { habits, mark, logs } = useHabits.getState();
    if (!habitId || !date || !habits.some((h) => h.id === habitId)) return;
    const action = response.actionIdentifier;
    if (action === ACTIONS.done) mark(habitId, date, { status: 'done', size: 'normal' });
    else if (action === ACTIONS.tiny) mark(habitId, date, { status: 'done', size: 'tiny' });
    else if (!logs[habitId]?.[date]) router.push({ pathname: '/log', params: { habit: habitId, date, ask: action === ACTIONS.skip ? '1' : '' } });
    void clearShown(habitId, date);
  }, [ready, response]);
}

export default function RootLayout() {
  const [loaded, fontError] = useFonts({ BarlowCondensed_600SemiBold, ...iconFonts });
  const ready = loaded || !!fontError;
  const colors = useColors();
  const mode = useMode();

  useEffect(startEffects, []);
  useEffect(() => {
    if (ready) SplashScreen.hide();
  }, [ready]);
  useEffect(() => {
    void SystemUI.setBackgroundColorAsync(colors.background);
  }, [colors.background]);
  // Dialogs and pickers belong to the phone, so they need telling when the app's theme differs from it.
  const chosen = useHabits((s) => s.settings.theme);
  useEffect(() => Appearance.setColorScheme(chosen === 'system' ? 'unspecified' : chosen), [chosen]);
  useReminderTaps(ready);

  if (!ready) return null;
  const base = mode === 'dark' ? DarkTheme : DefaultTheme;
  const theme = {
    ...base,
    colors: { ...base.colors, primary: colors.accent, background: colors.background, card: colors.background, text: colors.text, border: colors.line, notification: colors.gold },
  };
  const sheet = { presentation: 'formSheet', headerShown: false, sheetAllowedDetents: 'fitToContents', sheetGrabberVisible: true, sheetCornerRadius: 24, contentStyle: { backgroundColor: colors.background } } as const;

  return (
    <KeyboardProvider>
      <ThemeProvider value={theme}>
        <StatusBar style={mode === 'dark' ? 'light' : 'dark'} />
        <Stack screenOptions={{ headerShadowVisible: false, headerTitleStyle: { fontFamily: fonts.display, fontSize: 24 }, headerBackButtonDisplayMode: 'minimal' }}>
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
      </ThemeProvider>
    </KeyboardProvider>
  );
}
