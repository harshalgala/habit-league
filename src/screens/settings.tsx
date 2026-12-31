import Constants from 'expo-constants';
import { router } from 'expo-router';
import { useState } from 'react';
import { Alert, Linking, View } from 'react-native';
import { Button } from '@/components/button';
import { Field, TimeRow } from '@/components/fields';
import { Icon } from '@/components/icon';
import { Choices, Panel, Row, Screen, Section, SwitchRow } from '@/components/layout';
import { OnTimeRow } from '@/components/on-time';
import { Txt } from '@/components/text';
import { deleteValue } from '@/data/db';
import { backUpNow, lastBackup } from '@/data/effects';
import { exportFile, pickFile } from '@/data/files';
import { useHabits } from '@/data/habits';
import { askToNotify } from '@/data/notifications';
import { fromBackup, type Snapshot } from '@/domain/backup';
import { formatTime } from '@/domain/dates';
import { activeHabits } from '@/domain/periods';
import { api } from '@/league/api';
import { config } from '@/league/config';
import { useLeague } from '@/league/store';
import { useAction } from '@/league/use-action';
import { spacing, useColors } from '@/theme';
import { plural } from './words';

function confirmRestore(snapshot: Snapshot) {
  const { habits, restore } = useHabits.getState();
  const go = () => {
    restore(snapshot);
    router.dismissTo('/');
  };
  if (!habits.length) return go();
  Alert.alert('Replace what is on this phone?', `The backup has ${plural(snapshot.habits.length, 'habit')}. It replaces the ${plural(habits.length, 'habit')} here, history included.`, [
    { text: 'Cancel', style: 'cancel' },
    { text: 'Replace', style: 'destructive', onPress: go },
  ]);
}

function Account() {
  const { data, run: change } = useLeague();
  const cloudBackup = useHabits((s) => s.settings.cloudBackup);
  const { set } = useHabits.getState();
  const [name, setName] = useState(data?.me?.name ?? '');
  const [saved, setSaved] = useState(lastBackup);
  const { busy, error, run } = useAction();
  if (!data) return null;
  if (!data.me) return <Button title="Finish setting up your account" variant="secondary" onPress={() => router.dismissTo('/league')} />;
  const { me } = data;

  const toggle = (on: boolean) =>
    void run('backup', async () => {
      if (on && useHabits.getState().habits.length) {
        await backUpNow();
        setSaved(Date.now());
      } else if (!on) {
        await api.deleteBackup();
        deleteValue('backedUpAt');
        setSaved(null);
      }
      set({ cloudBackup: on });
    });
  const restore = () =>
    void run('restore', async () => {
      const backup = await api.loadBackup();
      const snapshot = backup && fromBackup(backup.data);
      if (snapshot) confirmRestore(snapshot);
      else Alert.alert('No online backup', 'Turn on Online backup on the phone that has your habits first.');
    });
  const remove = () =>
    Alert.alert('Delete your account?', "Your name, scores, friends, groups and online backup are erased for good. The habits on this phone stay.", [
      { text: 'Keep it', style: 'cancel' },
      { text: 'Delete account', style: 'destructive', onPress: () => void run('delete', async () => {
        await api.deleteAccount();
        deleteValue('backedUpAt');
        set({ cloudBackup: false });
        await api.signOut();
      }) },
    ]);

  return (
    <>
      {error ? <Txt color="danger" accessibilityRole="alert" accessibilityLiveRegion="polite">{error}</Txt> : null}
      <View style={{ gap: spacing.md }}>
        <Field label="Name on the board" value={name} onChangeText={setName} maxLength={30} returnKeyType="done" />
        {name.trim() && name.trim() !== me.name ? (
          <Button title="Save name" loading={busy === 'name'} onPress={() => void run('name', () => change(() => api.setProfile(name, me.color)))} />
        ) : null}
      </View>
      <Section
        title="Online backup"
        note={cloudBackup && saved ? `Last saved ${new Date(saved).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' })}.` : 'Only you can open it. Turning it off deletes it.'}>
        <SwitchRow title="Back up my habits" detail="So a lost phone doesn't cost you your history" on={cloudBackup} onChange={toggle} />
        <Row title="Restore from online backup" onPress={restore} />
      </Section>
      {data.blocked.length ? (
        <Section title="Blocked">
          {data.blocked.map((p) => (
            <Row key={p.id} title={p.name} right={<Button title="Unblock" variant="plain" onPress={() => void run(p.id, () => change(() => api.unblock(p.id)))} />} />
          ))}
        </Section>
      ) : null}
      <Section title="Account">
        <Row title="Sign out" right={null} onPress={() => void run('out', () => api.signOut())} />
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
      Alert.alert('Notifications are off', 'Turn them on for Habit League in your phone settings.', [
        { text: 'Not now', style: 'cancel' },
        { text: 'Open settings', onPress: () => void Linking.openSettings() },
      ]);
    }
  };
  const load = () =>
    void file.run('load', async () => {
      const picked = await pickFile();
      if (picked === 'invalid') Alert.alert("That file isn't a Habit League backup", 'Pick a file named habit-league followed by a date.');
      else if (picked) confirmRestore(picked);
    });

  return (
    <Screen>
      <View style={{ gap: spacing.md }}>
        <Txt variant="label" color="muted" accessibilityRole="header" style={{ paddingHorizontal: spacing.xs }}>Theme</Txt>
        <Choices label="Theme" value={settings.theme} onChange={(theme) => set({ theme })} options={[{ value: 'system', label: 'Same as phone' }, { value: 'light', label: 'Light' }, { value: 'dark', label: 'Dark' }]} />
      </View>

      <Section title="Reminders" note="Each habit can also have its own reminder. Open the habit to set it.">
        <SwitchRow title="Evening check-in" detail="Only when something is left to log" on={!!settings.eveningCheckIn} onChange={(on) => void checkIn(on)} />
        {settings.eveningCheckIn ? <TimeRow title="Time" time={settings.eveningCheckIn} onChange={(eveningCheckIn) => set({ eveningCheckIn })} /> : null}
        {settings.eveningCheckIn || habits.some((h) => h.reminder && !h.archivedOn) ? <OnTimeRow /> : null}
      </Section>

      <View style={{ gap: spacing.md }}>
        <Txt variant="label" color="muted" accessibilityRole="header" style={{ paddingHorizontal: spacing.xs }}>My day ends at</Txt>
        <Choices label="My day ends at" value={settings.dayStartHour} onChange={(dayStartHour) => set({ dayStartHour })} options={[0, 1, 2, 3, 4].map((h) => ({ value: h, label: h ? formatTime(`0${h}:00`) : 'Midnight' }))} />
        <Txt variant="small" color="muted" style={{ paddingHorizontal: spacing.xs }}>Up late? Check-ins before this time count for the day before.</Txt>
      </View>

      <Section title="Your data" note={activeHabits(habits).length ? undefined : 'Moving from another phone? Restore the file you saved there.'}>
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

      {signedIn ? <Account /> : config.enabled ? <Button title="Sign in for leagues and online backup" variant="secondary" onPress={() => router.push('/sign-in')} /> : null}

      <Panel>
        <Txt variant="heading" accessibilityRole="header">Privacy</Txt>
        <Txt color="muted">Your habits and the reasons you miss them stay on this phone. If you join a league, friends and group members see your name, weekly score, check-in counts, streak and comeback score, and nothing else. Online backup is off unless you turn it on. No ads and no tracking.</Txt>
      </Panel>
      <Section>
        <Row title="How scores work" onPress={() => router.push('/how-it-works')} />
      </Section>
      <Txt variant="small" color="muted" style={{ textAlign: 'center' }}>Habit League {Constants.expoConfig?.version}</Txt>
    </Screen>
  );
}
