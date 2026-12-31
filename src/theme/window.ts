import * as SystemUI from 'expo-system-ui';
import { useEffect } from 'react';
import { Appearance } from 'react-native';
import type { Settings } from '@/domain/types';

/** Colours what the system draws around the app. */
export function useWindowTheme(chosen: Settings['theme'], background: string) {
  useEffect(() => {
    void SystemUI.setBackgroundColorAsync(background);
  }, [background]);
  // Dialogs and pickers belong to the phone, so they need telling when the app's theme differs from it.
  useEffect(() => Appearance.setColorScheme(chosen === 'system' ? 'unspecified' : chosen), [chosen]);
}
