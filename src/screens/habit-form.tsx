import { router, Stack } from 'expo-router';
import { useState } from 'react';
import { Linking, Pressable, View } from 'react-native';
import { ask } from '@/components/ask';
import { Button } from '@/components/button';
import { Field } from '@/components/fields';
import { goBack } from '@/components/go-back';
import { HABIT_ICONS, Icon } from '@/components/icon';
import { Choices, Chip, Row, Screen, Section, SwitchRow } from '@/components/layout';
import { OnTimeRow } from '@/components/on-time';
import { Txt } from '@/components/text';
import { TimeRow } from '@/components/time-row';
import { web } from '@/data/device';
import { useHabits, type Draft } from '@/data/habits';
import { askToNotify } from '@/data/notifications';
import { suggestedTime } from '@/data/templates';
import { withReminder, withTimeOfDay } from '@/domain/diagnosis';
import { WEEKDAYS } from '@/domain/dates';
import { TIMES_OF_DAY } from '@/domain/types';
import { config } from '@/league/config';
import { radius, spacing, TOUCH, useColors } from '@/theme';
import { TIME_NAMES } from './words';

const FALLBACK = { tiny: 'Just a little', normal: 'The usual', stretch: 'Going further' };

export function HabitForm({ id, initial }: { id?: string; initial: Draft }) {
  const colors = useColors();
  const { add, edit, archive, remove } = useHabits.getState();
  const [draft, setDraft] = useState(initial);
  const [tried, setTried] = useState(false);
  const change = (part: Partial<Draft>) => setDraft((d) => ({ ...d, ...part }));
  const { schedule } = draft;
  const paused = schedule.kind === 'paused';
  const noName = !draft.name.trim();

  const save = () => {
    setTried(true);
    if (noName) return;
    const sizes = Object.fromEntries(
      Object.entries(draft.sizes).map(([k, v]) => [k, v.trim() || FALLBACK[k as keyof typeof FALLBACK]]),
    ) as Draft['sizes'];
    const clean = { ...draft, name: draft.name.trim(), sizes };
    if (id) edit(id, clean);
    else add(clean);
    goBack();
  };

  const setReminder = async (on: boolean) => {
    change({ reminder: on ? suggestedTime(draft.timeOfDay) : null });
    if (on && !(await askToNotify())) {
      change({ reminder: null });
      ask('Notifications are off', 'Turn them on for Habit League in your phone settings to get reminders.', [
        { text: 'Not now', style: 'cancel' },
        { text: 'Open settings', onPress: () => void Linking.openSettings() },
      ]);
    }
  };

  const toggleDay = (day: number) => {
    if (schedule.kind !== 'days') return;
    const days = schedule.days.includes(day) ? schedule.days.filter((d) => d !== day) : [...schedule.days, day].sort();
    if (days.length) change({ schedule: { kind: 'days', days } });
  };

  return (
    <Screen>
      <Stack.Screen options={{ title: id ? 'Edit habit' : 'New habit' }} />
      <Field
        label="Habit"
        value={draft.name}
        onChangeText={(name) => change({ name })}
        placeholder="Read"
        maxLength={60}
        autoFocus={!id && !initial.name}
        returnKeyType="done"
        error={tried && noName ? 'Give the habit a name.' : null}
      />

      <View style={{ gap: spacing.md }}>
        <View style={{ gap: 2 }}>
          <Txt variant="heading" accessibilityRole="header">Three sizes</Txt>
          <Txt variant="small" color="muted">On a bad day, the tiny one still keeps your streak. Make it something you could do half asleep.</Txt>
        </View>
        <Field label="Tiny" value={draft.sizes.tiny} onChangeText={(tiny) => change({ sizes: { ...draft.sizes, tiny } })} placeholder="1 page" maxLength={80} />
        <Field label="Normal" value={draft.sizes.normal} onChangeText={(normal) => change({ sizes: { ...draft.sizes, normal } })} placeholder="20 minutes" maxLength={80} />
        <Field label="Stretch" value={draft.sizes.stretch} onChangeText={(stretch) => change({ sizes: { ...draft.sizes, stretch } })} placeholder="A whole chapter" maxLength={80} />
      </View>

      <View style={{ gap: spacing.md }}>
        <Txt variant="heading" accessibilityRole="header">How often</Txt>
        <Choices
          label="How often"
          value={paused ? null : schedule.kind}
          options={[
            { value: 'days', label: 'Set days' },
            { value: 'weekly', label: 'Times a week' },
          ]}
          onChange={(kind) =>
            change({ schedule: kind === 'days' ? { kind, days: [0, 1, 2, 3, 4, 5, 6] } : { kind: 'weekly', times: 3 } })
          }
        />
        {schedule.kind === 'days' ? (
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs }}>
            {WEEKDAYS.map((name, day) => (
              <Chip key={name} role="checkbox" grow narrow spoken={name} label={name.slice(0, 2)} on={schedule.days.includes(day)} onPress={() => toggleDay(day)} />
            ))}
          </View>
        ) : null}
        {schedule.kind === 'weekly' ? (
          <Choices
            label="Times a week"
            value={schedule.times}
            options={[1, 2, 3, 4, 5, 6].map((n) => ({ value: n, label: String(n), spoken: n === 1 ? 'Once a week' : `${n} times a week` }))}
            onChange={(times) => change({ schedule: { kind: 'weekly', times } })}
          />
        ) : null}
        {paused ? <Txt color="muted">This habit is paused. Pick a plan to start it again.</Txt> : null}
      </View>

      <View style={{ gap: spacing.md }}>
        <Txt variant="heading" accessibilityRole="header">When</Txt>
        <Choices label="Time of day" value={draft.timeOfDay} options={TIMES_OF_DAY.map((value) => ({ value, label: TIME_NAMES[value] }))} onChange={(timeOfDay) => setDraft((d) => withTimeOfDay(d, timeOfDay))} />
        {/* Without accounts nothing connects this browser to a phone that could ring. */}
        {web && !config.enabled ? null : (
          <Section>
            <SwitchRow title="Reminder" detail={web ? 'Comes from the app on your phone, signed in to the same account' : "Skipped once you've logged it"} on={!!draft.reminder} onChange={(on) => void setReminder(on)} />
            {draft.reminder ? <TimeRow title="Time" time={draft.reminder} onChange={(reminder) => setDraft((d) => withReminder(d, reminder))} /> : null}
            {draft.reminder ? <OnTimeRow /> : null}
          </Section>
        )}
      </View>

      <View style={{ gap: spacing.md }}>
        <Txt variant="heading" accessibilityRole="header">Icon</Txt>
        <View accessibilityRole="radiogroup" accessibilityLabel="Icon" style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm }}>
          {Object.entries(HABIT_ICONS).map(([key, { label }]) => {
            const on = draft.icon === key;
            return (
              <Pressable
                key={key}
                accessibilityRole="radio"
                accessibilityLabel={label}
                aria-checked={on}
                onPress={() => change({ icon: key })}
                style={{ width: TOUCH, height: TOUCH, borderRadius: radius.md, borderCurve: 'continuous', alignItems: 'center', justifyContent: 'center', backgroundColor: on ? colors.accent : colors.sunken }}>
                <Icon name={key} color={on ? colors.onAccent : colors.text} />
              </Pressable>
            );
          })}
        </View>
      </View>

      <Button title={id ? 'Save changes' : 'Add habit'} onPress={save} />

      {id ? (
        <Section note="Archiving hides a habit and keeps its history. You can bring it back from Settings.">
          {paused ? null : (
            <Row title="Pause" detail="Nothing counts as missed until you start again" right={null} onPress={() => {
              edit(id, { ...initial, schedule: { kind: 'paused' } });
              goBack();
            }} />
          )}
          <Row title="Archive" right={null} onPress={() => {
            archive(id, true);
            router.dismissTo('/');
          }} />
          <Row title="Delete habit and history" danger onPress={() =>
            ask(`Delete ${initial.name}?`, "Its whole history goes too. This can't be undone.", [
              { text: 'Keep it', style: 'cancel' },
              { text: 'Delete', style: 'destructive', onPress: () => {
                router.dismissTo('/');
                remove(id);
              } },
            ])
          } />
        </Section>
      ) : null}
    </Screen>
  );
}
