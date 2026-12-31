import { Stack } from 'expo-router';
import type { ReactNode } from 'react';
import { fonts } from '@/theme';

export function TabStack({ title, right }: { title: string; right?: () => ReactNode }) {
  return (
    <Stack screenOptions={{ headerShadowVisible: false, headerTitleStyle: { fontFamily: fonts.display, fontSize: 28 } }}>
      <Stack.Screen name="index" options={{ title, headerRight: right }} />
    </Stack>
  );
}
