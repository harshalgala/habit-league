import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, View } from 'react-native';
import { Button } from '@/components/button';
import { Chip, Section } from '@/components/layout';
import { Mark, type MarkState } from '@/components/mark';
import { Txt } from '@/components/text';
import { useHabits, type Mark as Change } from '@/data/habits';
import { haptics } from '@/data/haptics';
import { relativeDay } from '@/domain/dates';
import { REASONS, SIZES, type DateKey } from '@/domain/types';
import { spacing, useColors } from '@/theme';
import { REASON_NAMES, SIZE_NAMES } from './words';

function Option({ mark, title, detail, on, onPress }: { mark: MarkState; title: string; detail?: string; on: boolean; onPress: () => void }) {
  const colors = useColors();
  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityState={{ checked: on }}
      accessibilityLabel={[title, detail].filter(Boolean).join(', ')}
      onPress={onPress}
      style={({ pressed }) => ({
        minHeight: 60,
        paddingHorizontal: spacing.lg,
        paddingVertical: spacing.md,
        flexDirection: 'row',
        alignItems: 'center',
        gap: spacing.md,
        backgroundColor: on ? colors.accentSoft : pressed ? colors.sunken : undefined,
      })}>
      <Mark state={mark} size={28} />
      <View style={{ flex: 1 }}>
        <Txt variant="heading">{title}</Txt>
        {detail ? <Txt variant="small" color="muted">{detail}</Txt> : null}
      </View>
    </Pressable>
  );
}

export function LogSheet({ id, date, ask }: { id: string; date: DateKey; ask?: boolean }) {
  const colors = useColors();
  const habit = useHabits((s) => s.habits.find((h) => h.id === id));
  const entry = useHabits((s) => s.logs[id]?.[date]);
  const today = useHabits((s) => s.today);
  const { mark, clear } = useHabits.getState();
  const [asking, setAsking] = useState(ask || entry?.status === 'missed');
  if (!habit) return null;

  const choose = (change: Change) => {
    if (change.status === 'done') haptics.success();
    else haptics.tick();
    mark(id, date, change);
    router.back();
  };

  return (
    <View style={{ padding: spacing.lg, paddingTop: spacing.xl, paddingBottom: spacing.xxl, gap: spacing.lg, backgroundColor: colors.background }}>
      <View style={{ gap: 2 }}>
        <Txt variant="title" accessibilityRole="header">{habit.name}</Txt>
        <Txt color="muted">{relativeDay(date, today)}</Txt>
      </View>
      <Section>
        {SIZES.map((size) => (
          <Option
            key={size}
            mark={size}
            title={SIZE_NAMES[size]}
            detail={habit.sizes[size]}
            on={entry?.status === 'done' && entry.size === size}
            onPress={() => choose({ status: 'done', size })}
          />
        ))}
      </Section>
      <Section>
        <Option mark="missed" title={date === today ? 'Not today' : 'Missed it'} on={entry?.status === 'missed'} onPress={() => setAsking(true)} />
        {asking ? (
          <View style={{ padding: spacing.lg, gap: spacing.md }}>
            <Txt variant="label" color="muted">What got in the way?</Txt>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm }}>
              {REASONS.map((reason) => (
                <Chip key={reason} role="radio" grow label={REASON_NAMES[reason]} on={entry?.reason === reason} onPress={() => choose({ status: 'missed', reason })} />
              ))}
            </View>
          </View>
        ) : null}
        <Option mark="off" title="Day off" detail="Ill, travelling or resting. Your streak is safe." on={entry?.status === 'off'} onPress={() => choose({ status: 'off' })} />
      </Section>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm }}>
        <Button title="Habit details" variant="secondary" style={{ flexGrow: 1 }} onPress={() => router.replace({ pathname: '/habit/[id]', params: { id } })} />
        {entry ? (
          <Button
            title="Clear"
            variant="plain"
            onPress={() => {
              clear(id, date);
              router.back();
            }}
          />
        ) : null}
      </View>
    </View>
  );
}
