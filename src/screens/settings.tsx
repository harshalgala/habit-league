import Constants from 'expo-constants';
import { router } from 'expo-router';
import { useState } from 'react';
import { Linking, View } from 'react-native';
import { ask } from '@/components/ask';
import { Button } from '@/components/button';
import { Field } from '@/components/fields';
import { Icon } from '@/components/icon';
import { Choices, Panel, Row, Screen, Section, SwitchRow } from '@/components/layout';
import { OnTimeRow } from '@/components/on-time';
import { Txt } from '@/components/text';
import { TimeRow } from '@/components/time-row';
import { HERE, web } from '@/data/device';
import { exportFile, pickFile } from '@/data/files';
import { useHabits } from '@/data/habits';
import { askToNotify } from '@/data/notifications';
import { deleteAccount, signOutAndClear, turnOffSync, turnOnSync, useSync } from '@/data/sync';
import type { Snapshot } from '@/domain/backup';
import { formatTime } from '@/domain/dates';
import { activeHabits } from '@/domain/periods';
import { api } from '@/league/api';
import { config } from '@/league/config';
import { useLeague } from '@/league/store';
import { useAction } from '@/league/use-action';
import { spacing, useColors } from '@/theme';
import { InstallSection } from './install';
import { plural } from './words';

function confirmRestore(snapshot: Snapshot) {
  const { habits, restore } = useHabits.getState();
  const go = () => {
    restore(snapshot);
    router.dismissTo('/');
  };
  if (!habits.length) return go();
  const everywhere = useSync.getState().on ? ' This happens on all your devices.' : '';
  ask(`Replace what is ${HERE}?`, `The backup has ${plural(snapshot.habits.length, 'habit')}. It replaces the ${plural(habits.length, 'habit')} here, history included.${everywhere}`, [
    { text: 'Cancel', style: 'cancel' },
    { text: 'Replace', style: 'destructive', onPress: go },
  ]);
}

const time = (at: number) => new Date(at).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' });

function syncNote({ on, state, at, error }: ReturnType<typeof useSync.getState>) {
  if (state === 'gone') return 'The copy in your account was erased on another device. Your habits are still here.';
  if (!on) return 'Your habits are then kept with your account. No other member can see them.';
  if (state === 'waiting') return error ?? "Can't reach your account right now. What you log is kept here and sent when you're back online.";
  return at ? `Last matched ${time(at)}.` : 'Matching…';
}

function Account() {
  const { data, run: change } = useLeague();
  const sync = useSync();
  const { busy, error, run } = useAction();
  const me = data?.me;
  // Opened by its web address, this screen is there before the name is.
  const [typed, setTyped] = useState<string | null>(null);
  const name = typed ?? me?.name ?? '';

  const toggle = (on: boolean) => {
    if (on) return void run('sync', turnOnSync);
    ask('Stop matching this device?', `Your habits stay ${HERE}. Do you also want to erase the copy in your account? Your other devices keep theirs.`, [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Stop and erase', style: 'destructive', onPress: () => void run('sync', () => turnOffSync(true)) },
      { text: 'Stop', onPress: () => void run('sync', () => turnOffSync(false)) },
    ]);
  };
  const signOut = () => {
    if (!sync.on) return void run('out', () => api.signOut());
    ask('Sign out', `Your habits are saved in your account. Should they also stay ${HERE}?`, [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Remove them', style: 'destructive', onPress: () => void run('out', async () => {
        if (await signOutAndClear()) router.dismissTo('/');
        else ask('Not everything is saved yet', "Some of what you logged hasn't reached your account. Connect to the internet and try again.");
      }) },
      { text: 'Keep them', onPress: () => void run('out', () => api.signOut()) },
    ]);
  };
  const remove = () =>
    ask('Delete your account?', `Your name, scores, friends, groups and the habits in your account are erased for good. The habits ${HERE} stay.`, [
      { text: 'Keep it', style: 'cancel' },
      { text: 'Delete account', style: 'destructive', onPress: () => void run('delete', deleteAccount) },
    ]);

  return (
    <>
      {error ? <Txt color="danger" accessibilityRole="alert" accessibilityLiveRegion="polite">{error}</Txt> : null}
      <Section title="Your devices" note={syncNote(sync)}>
        <SwitchRow title="Same habits on every device" detail="Your phone and the web show the same habits and check-ins" on={sync.on} onChange={toggle} />
      </Section>
      {me ? (
        <View style={{ gap: spacing.md }}>
          <Field label="Name on the board" value={name} onChangeText={setTyped} maxLength={30} returnKeyType="done" />
          {name.trim() && name.trim() !== me.name ? (
            <Button title="Save name" loading={busy === 'name'} onPress={() => void run('name', () => change(() => api.setProfile(name, me.color)))} />
          ) : null}
        </View>
      ) : null}
      {data?.blocked.length ? (
        <Section title="Blocked">
          {data.blocked.map((p) => (
            <Row key={p.id} title={p.name} right={<Button title="Unblock" variant="plain" onPress={() => void run(p.id, () => change(() => api.unblock(p.id)))} />} />
          ))}
        </Section>
      ) : null}
      <Section title="Account">
        {data && !me ? <Row title="Join the league" detail="Pick a name and add friends" onPress={() => router.dismissTo('/league')} /> : null}
        <Row title="Sign out" right={null} onPress={signOut} />
        <Row title="Delete account" danger onPress={remove} />
      </Section>
    </>
  );
}

export function Settings() {
  const colors = useColors();
  const { habits, settings, set } = useHabits();
  const signedIn = useLeague((s) => s.signedIn);
  const file = useAction();
  const archived = habits.filter((h) => h.archivedOn);

  const checkIn = async (on: boolean) => {
    set({ eveningCheckIn: on ? '20:30' : null });
    if (on && !(await askToNotify())) {
      set({ eveningCheckIn: null });
      ask('Notifications are off', 'Turn them on for Habit League in your phone settings.', [
        { text: 'Not now', style: 'cancel' },
        { text: 'Open settings', onPress: () => void Linking.openSettings() },
      ]);
    }
  };
  const load = () =>
    void file.run('load', async () => {
      const picked = await pickFile();
      if (picked === 'invalid') ask("That file isn't a Habit League backup", 'Pick a file named habit-league followed by a date.');
      else if (picked) confirmRestore(picked);
    });

  return (
    <Screen>
      <View style={{ gap: spacing.md }}>
        <Txt variant="label" color="muted" accessibilityRole="header" style={{ paddingHorizontal: spacing.xs }}>Theme</Txt>
        <Choices label="Theme" value={settings.theme} onChange={(theme) => set({ theme })} options={[{ value: 'system', label: web ? 'Same as device' : 'Same as phone' }, { value: 'light', label: 'Light' }, { value: 'dark', label: 'Dark' }]} />
      </View>

      {web ? null : (
        <Section title="Reminders" note="Each habit can also have its own reminder. Open the habit to set it.">
          <SwitchRow title="Evening check-in" detail="Only when something is left to log" on={!!settings.eveningCheckIn} onChange={(on) => void checkIn(on)} />
          {settings.eveningCheckIn ? <TimeRow title="Time" time={settings.eveningCheckIn} onChange={(eveningCheckIn) => set({ eveningCheckIn })} /> : null}
          {settings.eveningCheckIn || habits.some((h) => h.reminder && !h.archivedOn) ? <OnTimeRow /> : null}
        </Section>
      )}

      <View style={{ gap: spacing.md }}>
        <Txt variant="label" color="muted" accessibilityRole="header" style={{ paddingHorizontal: spacing.xs }}>My day ends at</Txt>
        <Choices label="My day ends at" value={settings.dayStartHour} onChange={(dayStartHour) => set({ dayStartHour })} options={[0, 1, 2, 3, 4].map((h) => ({ value: h, label: h ? formatTime(`0${h}:00`) : 'Midnight' }))} />
        <Txt variant="small" color="muted" style={{ paddingHorizontal: spacing.xs }}>Up late? Check-ins before this time count for the day before.</Txt>
      </View>

      <Section title="Your data" note={activeHabits(habits).length ? undefined : 'Coming from another device? Restore the file you saved there.'}>
        <Row title="Save a backup file" onPress={() => void file.run('save', exportFile)} />
        <Row title="Restore a backup file" onPress={load} />
      </Section>
      {file.error ? <Txt color="danger" accessibilityRole="alert">{file.error}</Txt> : null}

      {archived.length ? (
        <Section title="Archived habits">
          {archived.map((h) => (
            <Row key={h.id} left={<Icon name={h.icon} color={colors.muted} />} title={h.name} onPress={() => router.push({ pathname: '/habit/[id]', params: { id: h.id } })} />
          ))}
        </Section>
      ) : null}

      {signedIn ? <Account /> : config.enabled ? <Button title="Sign in for leagues and all your devices" variant="secondary" onPress={() => router.push('/sign-in')} /> : null}

      <Panel>
        <Txt variant="heading" accessibilityRole="header">Privacy</Txt>
        <Txt color="muted">
          {`Your habits and the reasons you miss them stay ${HERE}, unless you choose to have the same habits on every device. Then they are also kept with your account. No other member can see them there, though whoever runs the server could. If you join a league, friends and group members see your name, weekly score, check-in counts, streak and comeback score, and nothing else. No ads and no tracking.`}
        </Txt>
      </Panel>
      <InstallSection />
      <Section>
        <Row title="How scores work" onPress={() => router.push('/how-it-works')} />
      </Section>
      <Txt variant="small" color="muted" style={{ textAlign: 'center' }}>Habit League {Constants.expoConfig?.version}</Txt>
    </Screen>
  );
}
