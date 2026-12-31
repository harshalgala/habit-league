import { router } from 'expo-router';
import { Pressable, View } from 'react-native';
import { Button } from '@/components/button';
import { Figure, Figures, ReasonList } from '@/components/figures';
import { Icon } from '@/components/icon';
import { Panel, Screen, Section } from '@/components/layout';
import { Mark, type MarkState } from '@/components/mark';
import { Txt } from '@/components/text';
import { useHabits } from '@/data/habits';
import { addDays, eachDay, weekStart } from '@/domain/dates';
import { weekScore } from '@/domain/league-score';
import { activeHabits, isDue, periodsOf, planOn } from '@/domain/periods';
import { comebackOf, consistencyOf, countReasons, gapsOf, streakOf } from '@/domain/stats';
import type { Habit } from '@/domain/types';
import { spacing, useColors } from '@/theme';
import { markOf, streakText } from './words';

function HabitSummary({ habit }: { habit: Habit }) {
  const colors = useColors();
  const log = useHabits((s) => s.logs[habit.id]) ?? {};
  const today = useHabits((s) => s.today);
  const periods = periodsOf(habit, log, today);
  const kept = consistencyOf(periods, addDays(today, -29));
  const { current } = streakOf(periods);
  const text = [kept === null ? 'Just started' : `Kept ${kept}% in 30 days`, current > 1 ? streakText(current, habit, today) : null].filter(Boolean).join(' · ');
  const week = eachDay(addDays(today, -6), today);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${habit.name}, ${text}`}
      onPress={() => router.push({ pathname: '/habit/[id]', params: { id: habit.id } })}
      style={({ pressed }) => ({ padding: spacing.lg, gap: spacing.md, backgroundColor: pressed ? colors.sunken : undefined })}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.md }}>
        <Icon name={habit.icon} color={colors.accent} />
        <View style={{ flex: 1 }}>
          <Txt variant="heading">{habit.name}</Txt>
          <Txt variant="small" color="muted">{text}</Txt>
        </View>
        <Icon name="forward" size={20} color={colors.muted} />
      </View>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', paddingLeft: 24 + spacing.md, paddingRight: spacing.xl }}>
        {week.map((d) => {
          const missed = !log[d] && isDue(habit, d) && d < today && planOn(habit, d)?.kind === 'days';
          const state: MarkState = log[d] ? markOf(log[d]) : missed ? 'missed' : d === today && isDue(habit, d) ? 'open' : 'none';
          return <Mark key={d} state={state} size={20} />;
        })}
      </View>
    </Pressable>
  );
}

export function Progress() {
  const { habits, logs, today } = useHabits();
  const active = activeHabits(habits);
  if (!active.length)
    return (
      <Screen>
        <View style={{ gap: spacing.md }}>
          <Txt variant="title" accessibilityRole="header">Nothing to show yet</Txt>
          <Txt color="muted">Add a habit and log it once. Your streaks and comeback score appear here.</Txt>
          <Button title="Add a habit" onPress={() => router.push('/habit-form')} />
        </View>
      </Screen>
    );

  const week = weekScore(habits, logs, weekStart(today));
  const gaps = active.flatMap((h) => gapsOf(periodsOf(h, logs[h.id], today), today));
  const comeback = comebackOf(gaps);
  const returns = gaps.filter((g) => g.returned);
  const quick = returns.filter((g) => g.misses === 1).length;
  const reasons = countReasons(active.map((h) => logs[h.id]), addDays(today, -29));

  return (
    <Screen>
      <Panel style={{ gap: spacing.lg }}>
        <Figures>
          <Figure label="Score this week" value={String(week.score)} unit="of 100" />
          <Figure label="Comeback score" value={comeback === null ? '–' : String(comeback)} unit={comeback === null ? undefined : 'of 100'} />
        </Figures>
        <Txt color="muted">
          {comeback === null
            ? 'Miss a day and come back at the next chance, and your comeback score starts at 100.'
            : returns.length
              ? `You came back ${returns.length === 1 ? 'once' : `${returns.length} times`} in the last 90 days${quick ? `, ${quick === returns.length ? 'every time' : quick === 1 ? 'once' : `${quick} times`} at the very next chance` : ''}.`
              : 'One check-in, even a tiny one, starts your comeback.'}
        </Txt>
        <Button title="How scores work" variant="secondary" onPress={() => router.push('/how-it-works')} />
      </Panel>

      <Section title="Last 7 days">
        {active.map((h) => (
          <HabitSummary key={h.id} habit={h} />
        ))}
      </Section>

      {Object.values(reasons).some(Boolean) ? (
        <View style={{ gap: spacing.sm }}>
          <Txt variant="label" color="muted" accessibilityRole="header" style={{ paddingHorizontal: spacing.xs }}>What got in the way, last 30 days</Txt>
          <Panel><ReasonList counts={reasons} /></Panel>
        </View>
      ) : null}
    </Screen>
  );
}
