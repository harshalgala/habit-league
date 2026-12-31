import type { ReactNode } from 'react';
import { View } from 'react-native';
import { spacing } from '@/theme';
import { IconButton } from './button';
import { goBack } from './go-back';
import { TopLayer } from './top-layer.web';

export function Sheet({ label, header, children }: { label: string; header: ReactNode; children: ReactNode }) {
  return (
    <TopLayer label={label} onClose={goBack}>
      <View style={{ padding: spacing.xl, gap: spacing.lg }}>
        <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: spacing.sm }}>
          <View style={{ flex: 1 }}>{header}</View>
          <View style={{ marginTop: -spacing.md, marginRight: -spacing.md }}>
            <IconButton icon="close" label="Close" onPress={goBack} />
          </View>
        </View>
        {children}
      </View>
    </TopLayer>
  );
}

/** Keeps the screen underneath in view. */
export const sheetOptions = { presentation: 'transparentModal', headerShown: false } as const;
