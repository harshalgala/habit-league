import { View } from 'react-native';
import { Button } from '@/components/button';
import { Icon } from '@/components/icon';
import { Chip, Panel } from '@/components/layout';
import { Txt } from '@/components/text';
import { useHabits } from '@/data/habits';
import { web } from '@/data/device';
import { haptics } from '@/data/haptics';
import { relativeDayInText } from '@/domain/dates';
import type { Question } from '@/domain/check-in';
import type { Suggestion } from '@/domain/diagnosis';
import { REASONS, type DateKey } from '@/domain/types';
import { config } from '@/league/config';
import { spacing, useColors } from '@/theme';
import { plural, REASON_NAMES } from '../words';

/** One tap says why a habit was missed. Asked once per miss, one habit at a time. */
export function MissCard({ question, more }: { question: Question; more: number }) {
  const { today, mark } = useHabits.getState();
  const { habit, date, week } = question;
  const answer = (reason: (typeof REASONS)[number] | null) => {
    haptics.tick();
    mark(habit.id, date, { status: 'missed', reason });
  };
  return (
    <Panel>
      <View style={{ gap: 2 }}>
        <Txt variant="heading" accessibilityRole="header">
          {week ? `What got in the way of ${habit.name} last week?` : `What got in the way of ${habit.name}?`}
        </Txt>
        <Txt variant="small" color="muted">
          {week ? 'It fell short of the plan.' : `Not logged ${relativeDayInText(date, today)}.`}
          {more ? ` ${plural(more, 'more question')} after this.` : ''}
        </Txt>
      </View>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm }}>
        {REASONS.map((r) => (
          <Chip key={r} role="button" grow label={REASON_NAMES[r]} onPress={() => answer(r)} />
        ))}
      </View>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm }}>
        <Button
          title="I did do it"
          variant="secondary"
          style={{ flexGrow: 1 }}
          onPress={() => {
            haptics.success();
            mark(habit.id, date, { status: 'done', size: 'normal' });
          }}
        />
        <Button title="Skip" variant="plain" hint="Leaves the reason blank" onPress={() => answer(null)} />
      </View>
    </Panel>
  );
}

/** The change the app proposes after a few misses with the same cause. */
export function SuggestionCard({ suggestion, name }: { suggestion: Suggestion; name: string }) {
  const { accept, dismiss } = useHabits.getState();
  const colors = useColors();
  return (
    <Panel tone="accentSoft">
      <View style={{ flexDirection: 'row', gap: spacing.md }}>
        <Icon name="idea" color={colors.accent} />
        <View style={{ flex: 1, gap: spacing.xs }}>
          <Txt variant="heading" accessibilityRole="header">{name}</Txt>
          <Txt>{suggestion.finding} {suggestion.proposal}</Txt>
          {web && suggestion.fix.type === 'remind' ? <Txt variant="small" color="muted">{config.enabled ? 'Reminders come from the app on your phone.' : "A web page can't remind you. The phone app can."}</Txt> : null}
        </View>
      </View>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm }}>
        <Button
          title={suggestion.label}
          style={{ flexGrow: 1 }}
          onPress={() => {
            haptics.success();
            accept(suggestion);
          }}
        />
        <Button title="Not now" variant="plain" hint="Hides suggestions for this habit for two weeks" onPress={() => dismiss(suggestion.habitId)} />
      </View>
    </Panel>
  );
}

export function AwayCard({ from, to, days }: { from: DateKey; to: DateKey; days: number }) {
  const { takeOff, set } = useHabits.getState();
  return (
    <Panel>
      <View style={{ gap: 2 }}>
        <Txt variant="heading" accessibilityRole="header">Welcome back</Txt>
        <Txt color="muted">Nothing was logged for {plural(days, 'day')}. If you were ill or travelling, mark them as days off and your streaks stay as they were.</Txt>
      </View>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm }}>
        <Button
          title="Mark as days off"
          style={{ flexGrow: 1 }}
          onPress={() => {
            takeOff(from, to);
            set({ gapSeen: to });
          }}
        />
        <Button title="Just carry on" variant="plain" onPress={() => set({ gapSeen: to })} />
      </View>
    </Panel>
  );
}
