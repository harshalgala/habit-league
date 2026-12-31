import { Pressable, View } from 'react-native';
import { Mark, type MarkState } from '@/components/mark';
import { Txt } from '@/components/text';
import { useHabits } from '@/data/habits';
import { addDays, eachDay, formatDay, relativeDay } from '@/domain/dates';
import { dayProgress } from '@/domain/periods';
import type { DateKey } from '@/domain/types';
import { radius, spacing, useColors } from '@/theme';

/** The last seven days. Tapping one shows it, so a forgotten check-in is easy to add. */
export function WeekStrip({ selected, onSelect }: { selected: DateKey; onSelect: (date: DateKey) => void }) {
  const colors = useColors();
  const { habits, logs, today } = useHabits();
  return (
    <View accessibilityRole="radiogroup" accessibilityLabel="Day" style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
      {eachDay(addDays(today, -6), today).map((date) => {
        const { done, total } = dayProgress(habits, logs, date);
        const state: MarkState = !total ? 'none' : done === total ? 'normal' : done ? 'tiny' : date === today ? 'open' : 'missed';
        const on = date === selected;
        return (
          <Pressable
            key={date}
            accessibilityRole="radio"
            aria-checked={on}
            accessibilityLabel={`${relativeDay(date, today)}, ${total ? `${done} of ${total} done` : 'nothing planned'}`}
            onPress={() => onSelect(date)}
            style={({ pressed }) => ({
              flex: 1,
              maxWidth: 64,
              alignItems: 'center',
              gap: spacing.xs,
              paddingVertical: spacing.sm,
              borderRadius: radius.md,
              borderCurve: 'continuous',
              backgroundColor: on ? colors.accentSoft : undefined,
              opacity: pressed ? 0.6 : 1,
            })}>
            <Txt variant="label" color={on ? 'accent' : 'muted'} maxFontSizeMultiplier={1.4}>
              {formatDay(date, { weekday: 'narrow' })}
            </Txt>
            <Mark state={state} size={24} />
          </Pressable>
        );
      })}
    </View>
  );
}
