import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { Button } from '@/components/button';
import { Icon } from '@/components/icon';
import { Row, Screen, Section } from '@/components/layout';
import { Txt } from '@/components/text';
import { useHabits } from '@/data/habits';
import { TEMPLATES } from '@/data/templates';
import { openQuestions, timeAway } from '@/domain/check-in';
import { relativeDayInText } from '@/domain/dates';
import { diagnose, suggestedToday } from '@/domain/diagnosis';
import { activeHabits, dayProgress, isDue, planOn } from '@/domain/periods';
import { TIMES_OF_DAY, type DateKey, type Habit } from '@/domain/types';
import { config } from '@/league/config';
import { useLeague } from '@/league/store';
import { spacing, useColors } from '@/theme';
import { TIME_NAMES } from '../words';
import { AwayCard, MissCard, SuggestionCard } from './cards';
import { DeviceCard } from './device-card';
import { HabitRow } from './habit-row';
import { WeekStrip } from './week-strip';

const byTime = (a: Habit, b: Habit) => (a.reminder ?? '99').localeCompare(b.reminder ?? '99') || a.order - b.order;

function Welcome() {
  const colors = useColors();
  const signedIn = useLeague((s) => s.signedIn);
  return (
    <>
      <View style={{ gap: spacing.sm }}>
        <Txt variant="title" accessibilityRole="header">Start with one habit</Txt>
        <Txt color="muted">Every habit has a tiny version for bad days, so there is always something you can do. Pick one to begin. You can change everything about it.</Txt>
      </View>
      <Section>
        {TEMPLATES.map((t, i) => (
          <Row
            key={t.name}
            left={<Icon name={t.icon} color={colors.accent} />}
            title={t.name}
            detail={`On a bad day: ${t.sizes.tiny}`}
            onPress={() => router.push({ pathname: '/habit-form', params: { template: i } })}
          />
        ))}
      </Section>
      <View style={{ gap: spacing.sm }}>
        <Button title="Create my own" variant="secondary" onPress={() => router.push('/habit-form')} />
        <Button title="I have habits on another device" variant="plain" onPress={() => router.push(config.enabled && !signedIn ? '/sign-in' : '/settings')} />
      </View>
    </>
  );
}

export function Today() {
  const { habits, logs, settings, today } = useHabits();
  const [picked, setPicked] = useState<DateKey | null>(null);
  // Follow the real day unless an earlier one was picked, including past midnight.
  const date = picked && picked < today ? picked : today;

  const active = activeHabits(habits);
  if (!active.length)
    return (
      <Screen>
        <Welcome />
      </Screen>
    );

  const due = active.filter((h) => isDue(h, date));
  const daily = due.filter((h) => planOn(h, date)?.kind === 'days');
  const weekly = due.filter((h) => planOn(h, date)?.kind === 'weekly');
  const { done, total } = dayProgress(active, logs, date);

  const away = timeAway(active, logs, today, settings.gapSeen);
  const questions = away ? [] : openQuestions(active, logs, today);
  // One thing to think about at a time: misses first, then a single suggestion a day.
  const suggested = away || questions.length || suggestedToday(active, today) ? null : active.map((h) => ({ h, s: diagnose(h, logs[h.id], today) })).find((x) => x.s);

  return (
    <Screen>
      <View style={{ gap: spacing.lg }}>
        <WeekStrip selected={date} onSelect={(d) => setPicked(d === today ? null : d)} />
        <View accessible accessibilityLiveRegion="polite" style={{ flexDirection: 'row', alignItems: 'baseline', gap: spacing.sm, flexWrap: 'wrap' }}>
          {total ? (
            <>
              <Txt variant="score">{done === total ? 'All done' : `${done} of ${total}`}</Txt>
              <Txt color="muted">{done === total ? relativeDayInText(date, today) : `done ${relativeDayInText(date, today)}`}</Txt>
            </>
          ) : (
            <Txt variant="title">{date === today ? 'Nothing planned today' : 'Nothing was planned'}</Txt>
          )}
        </View>
      </View>

      {date === today && away ? <AwayCard {...away} /> : null}
      {date === today && questions.length ? <MissCard key={`${questions[0].habit.id}${questions[0].date}`} question={questions[0]} more={questions.length - 1} /> : null}
      {date === today && suggested?.s ? <SuggestionCard suggestion={suggested.s} name={suggested.h.name} /> : null}

      {away || questions.length || suggested?.s ? null : <DeviceCard />}

      {TIMES_OF_DAY.map((time) => (
        <Section key={time} title={TIME_NAMES[time]}>
          {daily.filter((h) => h.timeOfDay === time).sort(byTime).map((h) => (
            <HabitRow key={h.id} habit={h} date={date} />
          ))}
        </Section>
      ))}
      <Section title="Any day this week">
        {weekly.sort(byTime).map((h) => (
          <HabitRow key={h.id} habit={h} date={date} />
        ))}
      </Section>
    </Screen>
  );
}
