import { router } from 'expo-router';
import { Pressable, View } from 'react-native';
import { HABIT_ICONS, Icon } from '@/components/icon';
import { Mark } from '@/components/mark';
import { Txt } from '@/components/text';
import { useHabits } from '@/data/habits';
import { haptics } from '@/data/haptics';
import { goalSize } from '@/domain/diagnosis';
import { periodsOf } from '@/domain/periods';
import { streakOf } from '@/domain/stats';
import type { DateKey, Habit } from '@/domain/types';
import { spacing, useColors } from '@/theme';
import { entryText, markOf, streakText, weekText } from '../words';

export function HabitRow({ habit, date }: { habit: Habit; date: DateKey }) {
  const colors = useColors();
  const log = useHabits((s) => s.logs[habit.id]);
  const today = useHabits((s) => s.today);
  const { mark, clear } = useHabits.getState();

  const entry = log?.[date];
  const done = entry?.status === 'done';
  const goal = goalSize(habit, date);
  const periods = periodsOf(habit, log, today);
  const { current } = streakOf(periods);
  const week = weekText(periods.find((p) => p.start <= date && p.end >= date));
  const state = entryText(habit, entry) ?? habit.sizes[goal];
  const extra = [week, current > 1 && date === today ? streakText(current, habit, date) : null].filter(Boolean).join(' · ');

  const open = () => router.push({ pathname: '/log', params: { habit: habit.id, date } });
  const toggle = () => {
    if (done) {
      haptics.tick();
      clear(habit.id, date);
    } else {
      haptics.success();
      mark(habit.id, date, { status: 'done', size: goal });
    }
  };

  return (
    <View style={{ flexDirection: 'row', alignItems: 'center' }}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={[habit.name, state, extra].filter(Boolean).join(', ')}
        accessibilityHint="Choose a size, a day off or a reason"
        onPress={open}
        style={({ pressed }) => ({
          flex: 1,
          minHeight: 72,
          paddingLeft: spacing.lg,
          paddingVertical: spacing.md,
          flexDirection: 'row',
          alignItems: 'center',
          gap: spacing.md,
          backgroundColor: pressed ? colors.sunken : undefined,
        })}>
        <Icon name={habit.icon in HABIT_ICONS ? habit.icon : 'star'} color={done ? colors.accent : colors.muted} />
        <View style={{ flex: 1, gap: 1 }}>
          <Txt variant="heading">{habit.name}</Txt>
          <Txt variant="small" color="muted">{state}</Txt>
          {extra ? <Txt variant="small" color="muted">{extra}</Txt> : null}
        </View>
      </Pressable>
      <Pressable
        accessibilityRole="checkbox"
        accessibilityLabel={`${habit.name}, ${habit.sizes[goal]}`}
        accessibilityState={{ checked: done }}
        onPress={toggle}
        onLongPress={open}
        style={({ pressed }) => ({ width: 72, minHeight: 72, alignSelf: 'stretch', alignItems: 'center', justifyContent: 'center', opacity: pressed ? 0.6 : 1 })}>
        <Mark state={markOf(entry)} size={36} />
      </Pressable>
    </View>
  );
}
