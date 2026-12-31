import { router, Stack } from 'expo-router';
import { View } from 'react-native';
import { Button } from '@/components/button';
import { Figure, Figures, ReasonList } from '@/components/figures';
import { Panel, Row, Screen, Section } from '@/components/layout';
import { Mark } from '@/components/mark';
import { Txt } from '@/components/text';
import { useHabits } from '@/data/habits';
import { addDays, formatTime } from '@/domain/dates';
import { diagnose } from '@/domain/diagnosis';
import { currentSchedule, periodsOf, planOn } from '@/domain/periods';
import { comebackOf, consistencyOf, countReasons, countSizes, gapsOf, streakOf } from '@/domain/stats';
import { SIZES } from '@/domain/types';
import { spacing } from '@/theme';
import { Calendar } from './calendar';
import { SuggestionCard } from './today/cards';
import { plural, scheduleText, SIZE_NAMES, TIME_NAMES } from './words';

export function HabitDetail({ id }: { id: string }) {
  const habit = useHabits((s) => s.habits.find((h) => h.id === id));
  const log = useHabits((s) => s.logs[id]);
  const today = useHabits((s) => s.today);
  const { archive } = useHabits.getState();
  if (!habit) return <Screen><Txt>This habit was deleted.</Txt></Screen>;

  const month = addDays(today, -29);
  const periods = periodsOf(habit, log, today);
  const { current, best } = streakOf(periods);
  const comeback = comebackOf(gapsOf(periods, today));
  const kept = consistencyOf(periods, month);
  const reasons = countReasons([log], addDays(today, -89));
  const sizes = countSizes(log, month);
  const suggestion = diagnose(habit, log, today);
  const unit = planOn(habit, today)?.kind === 'weekly' ? 'week' : 'day';
  const plan = [scheduleText(currentSchedule(habit)), TIME_NAMES[habit.timeOfDay], habit.reminder ? `reminder at ${formatTime(habit.reminder)}` : null].filter(Boolean).join(', ');

  return (
    <Screen>
      <Stack.Screen options={{ title: habit.name }} />
      {habit.archivedOn ? (
        <Panel>
          <Txt>This habit is archived. Its history is kept.</Txt>
          <Button title="Bring it back" onPress={() => archive(id, false)} />
        </Panel>
      ) : null}
      {suggestion ? <SuggestionCard suggestion={suggestion} name="A change worth trying" /> : null}

      <Panel style={{ gap: spacing.lg }}>
        <Figures>
          <Figure label="Streak" value={String(current)} unit={current === 1 ? unit : `${unit}s`} />
          <Figure label="Comeback score" value={comeback === null ? '–' : String(comeback)} />
          <Figure label="Kept in 30 days" value={kept === null ? '–' : `${kept}%`} />
        </Figures>
        <Txt variant="small" color="muted">
          {comeback === null ? 'Your comeback score starts after your first miss.' : 'Comeback score: how quickly you return after a miss.'}
          {best > current ? ` Best streak: ${plural(best, unit)}.` : ''}
        </Txt>
      </Panel>

      <Panel>
        <Calendar habit={habit} />
      </Panel>

      <Section title="Three sizes" note="Counts are for the last 30 days.">
        {SIZES.map((s) => (
          <Row key={s} left={<Mark state={s} size={28} />} title={SIZE_NAMES[s]} detail={habit.sizes[s]} value={sizes[s] ? `${sizes[s]}×` : undefined} />
        ))}
      </Section>

      {Object.values(reasons).some(Boolean) ? (
        <View style={{ gap: spacing.sm }}>
          <Txt variant="label" color="muted" accessibilityRole="header" style={{ paddingHorizontal: spacing.xs }}>What gets in the way</Txt>
          <Panel><ReasonList counts={reasons} /></Panel>
        </View>
      ) : null}

      <Section title="Plan">
        <Row title={plan} onPress={() => router.push({ pathname: '/habit-form', params: { id } })} label={`Edit plan: ${plan}`} />
      </Section>
    </Screen>
  );
}
