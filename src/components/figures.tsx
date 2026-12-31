import type { ReactNode } from 'react';
import { View } from 'react-native';
import { REASONS, type Reason } from '@/domain/types';
import { radius, spacing, useColors } from '@/theme';
import { REASON_NAMES } from '@/screens/words';
import { Txt } from './text';

/** A number and what it means, read out together. */
export function Figure({ value, unit, label }: { value: string; unit?: string; label: string }) {
  return (
    <View accessible accessibilityLabel={`${label}: ${value === '–' ? 'nothing yet' : value}${unit ? ` ${unit}` : ''}`} style={{ flexGrow: 1, flexBasis: 90, gap: 2 }}>
      <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: spacing.xs }}>
        <Txt variant="number">{value}</Txt>
        {unit ? <Txt variant="small" color="muted">{unit}</Txt> : null}
      </View>
      <Txt variant="small" color="muted">{label}</Txt>
    </View>
  );
}

export const Figures = ({ children }: { children: ReactNode }) => (
  <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.lg }}>{children}</View>
);

export function ReasonList({ counts }: { counts: Record<Reason, number> }) {
  const colors = useColors();
  const rows = REASONS.filter((r) => counts[r]).sort((a, b) => counts[b] - counts[a]);
  const most = Math.max(...rows.map((r) => counts[r]));
  return (
    <View style={{ gap: spacing.md }}>
      {rows.map((r) => (
        <View key={r} accessible accessibilityLabel={`${REASON_NAMES[r]}: ${counts[r]}`} style={{ gap: spacing.xs }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
            <Txt>{REASON_NAMES[r]}</Txt>
            <Txt color="muted">{counts[r]}</Txt>
          </View>
          <View style={{ height: 8, borderRadius: radius.full, backgroundColor: colors.sunken }}>
            <View style={{ height: 8, borderRadius: radius.full, width: `${(100 * counts[r]) / most}%`, backgroundColor: colors.accent }} />
          </View>
        </View>
      ))}
    </View>
  );
}
