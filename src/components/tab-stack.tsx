import { Stack } from 'expo-router';
import type { ReactNode } from 'react';
import { headerOptions } from './header';

export function TabStack({ title, right }: { title: string; right?: () => ReactNode }) {
  return (
    <Stack screenOptions={headerOptions(28)}>
      <Stack.Screen name="index" options={{ title, headerRight: right }} />
    </Stack>
  );
}
