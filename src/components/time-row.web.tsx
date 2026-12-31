import { useId } from 'react';
import { View } from 'react-native';
import { radius, spacing, TOUCH, type, useColors, useMode } from '@/theme';
import { Txt } from './text';

/** The browser's own time field, which knows whether the reader uses a 12 or 24 hour clock. */
export function TimeRow({ title, time, onChange }: { title: string; time: string; onChange: (time: string) => void }) {
  const colors = useColors();
  const mode = useMode();
  const id = useId();
  return (
    <View style={{ minHeight: 56, paddingHorizontal: spacing.lg, paddingVertical: spacing.sm, flexDirection: 'row', alignItems: 'center', gap: spacing.md }}>
      <label htmlFor={id} style={{ flex: 1 }}>
        <Txt>{title}</Txt>
      </label>
      <input
        id={id}
        type="time"
        value={time}
        // Empty while a part of it is being retyped.
        onChange={(e) => e.target.value && onChange(e.target.value)}
        style={{
          font: 'inherit', fontSize: type.body.fontSize, minHeight: TOUCH, padding: `0 ${spacing.md}px`, boxSizing: 'border-box', colorScheme: mode,
          color: colors.text, backgroundColor: colors.sunken, border: 'none', borderRadius: radius.md,
        }}
      />
    </View>
  );
}
