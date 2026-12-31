import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, View } from 'react-native';
import { IconButton } from '@/components/button';
import { Mark, type MarkState } from '@/components/mark';
import { Txt } from '@/components/text';
import { useHabits } from '@/data/habits';
import { addDays, eachDay, formatDay, weekday, weekStart, WEEKDAYS } from '@/domain/dates';
import { isDue, planOn } from '@/domain/periods';
import type { DateKey, Habit } from '@/domain/types';
import { radius, spacing, useColors } from '@/theme';
import { entryText, markOf } from './words';

const firstOf = (key: DateKey) => `${key.slice(0, 7)}-01`;
const lastOf = (key: DateKey) => addDays(firstOf(addDays(firstOf(key), 31)), -1);

/** A month of one habit. Any past day can be opened and corrected. */
export function Calendar({ habit }: { habit: Habit }) {
  const colors = useColors();
  const log = useHabits((s) => s.logs[habit.id]) ?? {};
  const today = useHabits((s) => s.today);
  const [month, setMonth] = useState(firstOf(today));
  const end = lastOf(month);
  const days = eachDay(weekStart(month), addDays(end, 6 - weekday(end)));

  return (
    <View style={{ gap: spacing.sm }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <IconButton icon="back" label="Earlier month" disabled={month <= firstOf(habit.createdOn)} onPress={() => setMonth(firstOf(addDays(month, -1)))} />
        <Txt variant="heading" accessibilityRole="header" accessibilityLiveRegion="polite">{formatDay(month, { month: 'long', year: 'numeric' })}</Txt>
        <IconButton icon="forward" label="Later month" disabled={month >= firstOf(today)} onPress={() => setMonth(addDays(end, 1))} />
      </View>
      <View style={{ flexDirection: 'row' }} importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
        {WEEKDAYS.map((d) => (
          <Txt key={d} variant="small" color="muted" maxFontSizeMultiplier={1.4} style={{ flex: 1, textAlign: 'center' }}>{d[0]}</Txt>
        ))}
      </View>
      {Array.from({ length: days.length / 7 }, (_, w) => (
        <View key={days[w * 7]} style={{ flexDirection: 'row' }}>
          {days.slice(w * 7, w * 7 + 7).map((date) => {
            if (date < month || date > end) return <View key={date} style={{ flex: 1 }} />;
            const entry = log[date];
            const possible = date >= habit.createdOn && date <= today;
            const due = isDue(habit, date);
            const missed = !entry && due && date < today && planOn(habit, date)?.kind === 'days';
            const state: MarkState = entry ? markOf(entry) : missed ? 'missed' : due && date === today ? 'open' : 'none';
            const words = entryText(habit, entry) ?? (missed ? 'Not done' : date === today ? 'Not logged yet' : due ? 'Nothing logged' : 'Not planned');
            return (
              <Pressable
                key={date}
                disabled={!possible}
                accessibilityRole="button"
                accessibilityState={{ disabled: !possible }}
                accessibilityLabel={`${formatDay(date, { weekday: 'long', day: 'numeric', month: 'long' })}, ${possible ? words : 'not started'}`}
                onPress={() => router.push({ pathname: '/log', params: { habit: habit.id, date } })}
                style={({ pressed }) => ({
                  flex: 1,
                  minHeight: 56,
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: 3,
                  borderRadius: radius.sm,
                  backgroundColor: date === today ? colors.accentSoft : pressed ? colors.sunken : undefined,
                  opacity: possible ? 1 : 0.45,
                })}>
                <Txt variant="small" color={date === today ? 'accent' : 'muted'} maxFontSizeMultiplier={1.3}>{Number(date.slice(8))}</Txt>
                <Mark state={state} size={22} />
              </Pressable>
            );
          })}
        </View>
      ))}
    </View>
  );
}
