import type { ReactNode } from 'react';
import { View } from 'react-native';
import { spacing, useColors } from '@/theme';

/** The body of a screen that slides up from the bottom. The router draws the sheet itself. */
export function Sheet({ header, children }: { label: string; header: ReactNode; children: ReactNode }) {
  const colors = useColors();
  return (
    <View style={{ padding: spacing.lg, paddingTop: spacing.xl, paddingBottom: spacing.xxl, gap: spacing.lg, backgroundColor: colors.background }}>
      {header}
      {children}
    </View>
  );
}

export const sheetOptions = {
  presentation: 'formSheet',
  headerShown: false,
  sheetAllowedDetents: 'fitToContents',
  sheetGrabberVisible: true,
  sheetCornerRadius: 24,
} as const;
