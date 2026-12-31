import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { RefreshControl, View } from 'react-native';
import { Avatar } from '@/components/avatar';
import { Button } from '@/components/button';
import { Field } from '@/components/fields';
import { Icon } from '@/components/icon';
import { Choices, Panel, Row, Screen, Section } from '@/components/layout';
import { Txt } from '@/components/text';
import { HERE } from '@/data/device';
import { useHabits } from '@/data/habits';
import { share } from '@/data/sync';
import { addDays, weekStart } from '@/domain/dates';
import { api } from '@/league/api';
import { config } from '@/league/config';
import { useLeague } from '@/league/store';
import { useAction } from '@/league/use-action';
import { spacing, useColors } from '@/theme';
import { plural } from '../words';
import { Board } from './board';

function Intro() {
  return (
    <Screen>
      <View style={{ gap: spacing.md }}>
        <Txt variant="title" accessibilityRole="header">Keep each other going</Txt>
        <Txt color="muted">
          Add friends or start a group, and see who kept most of their own plan this week. Friends see your name, weekly score, how many check-ins you made, your streak and your comeback score. They never see which habits you have.
        </Txt>
      </View>
      {config.enabled ? (
        <Button title="Sign in to join" onPress={() => router.push('/sign-in')} />
      ) : (
        <Panel>
          <Txt variant="heading">Leagues aren't available in this version yet</Txt>
          <Txt color="muted">{`Everything else works, and your scores are already being counted ${HERE}. See them in Progress.`}</Txt>
        </Panel>
      )}
      <Button title="How scores work" variant="secondary" onPress={() => router.push('/how-it-works')} />
    </Screen>
  );
}

function NameForm() {
  const [name, setName] = useState('');
  const { busy, error, run } = useAction();
  return (
    <Screen>
      <View style={{ gap: spacing.xs }}>
        <Txt variant="title" accessibilityRole="header">What should friends call you?</Txt>
        <Txt color="muted">This is the name they see on the board. You can change it in Settings.</Txt>
      </View>
      <Field label="Your name" value={name} onChangeText={setName} maxLength={30} autoComplete="name" autoFocus error={error} returnKeyType="done" />
      <Button
        title="Continue"
        disabled={!name.trim()}
        loading={busy === 'name'}
        onPress={() =>
          void run('name', async () => {
            const color = [...name].reduce((n, c) => n + c.charCodeAt(0), 0) % 8;
            await useLeague.getState().run(() => api.setProfile(name, color));
            await share();
          })
        }
      />
    </Screen>
  );
}

export function LeagueTab() {
  const colors = useColors();
  const { signedIn, data, week, error: loadError, loading, refresh, run: change } = useLeague();
  const today = useHabits((s) => s.today);
  const [view, setView] = useState<'this' | 'last'>('this');
  const { busy, error, run } = useAction();
  const wanted = addDays(weekStart(today), view === 'this' ? 0 : -7);

  useEffect(() => {
    if (signedIn) void refresh(wanted);
  }, [signedIn, wanted, refresh]);

  if (signedIn === false) return <Intro />;
  if (data && !data.me) return <NameForm />;
  if (!data?.me)
    return (
      <Screen>
        {loadError ? (
          <Panel>
            <Txt accessibilityRole="alert">{loadError}</Txt>
            <Button title="Try again" onPress={() => void refresh(wanted)} />
          </Panel>
        ) : (
          <Txt color="muted" accessibilityLiveRegion="polite">Loading your league…</Txt>
        )}
      </Screen>
    );

  const act = (work: () => Promise<unknown>) => void run('act', () => change(work));
  const alone = data.board.length < 2;

  return (
    <Screen refresh={<RefreshControl refreshing={loading && week === wanted} onRefresh={() => void refresh(wanted)} colors={[colors.accent]} tintColor={colors.accent} progressBackgroundColor={colors.surface} />}>
      {loadError || error ? (
        <Txt color="danger" accessibilityRole="alert" accessibilityLiveRegion="polite">{error ?? loadError}</Txt>
      ) : null}

      {data.requests.length ? (
        <Section title="Friend requests">
          {data.requests.map((r) => (
            <View key={r.id} style={{ padding: spacing.lg, gap: spacing.md }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.md }}>
                <Avatar name={r.from.name} color={r.from.color} />
                <Txt variant="heading" style={{ flex: 1 }}>{r.from.name}</Txt>
              </View>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm }}>
                <Button title="Accept" style={{ flexGrow: 1 }} disabled={!!busy} onPress={() => act(() => api.answerInvite(r.id, true))} />
                <Button title="Decline" variant="secondary" style={{ flexGrow: 1 }} disabled={!!busy} onPress={() => act(() => api.answerInvite(r.id, false))} />
              </View>
            </View>
          ))}
        </Section>
      ) : null}

      {data.cheers.length ? (
        <Panel tone="accentSoft" style={{ flexDirection: 'row', alignItems: 'center' }}>
          <Icon name="cheered" color={colors.accent} />
          <Txt style={{ flex: 1 }}>
            {data.cheers.length === 1 ? `${data.cheers[0].name} cheered you on.` : `${data.cheers[0].name} and ${plural(data.cheers.length - 1, 'other')} cheered you on.`}
          </Txt>
        </Panel>
      ) : null}

      <Choices label="Week" value={view} onChange={setView} options={[{ value: 'this', label: 'This week' }, { value: 'last', label: 'Last week' }]} />
      {week === wanted ? (
        <Board title="Friends" rows={data.board} me={data.me.id} live={view === 'this'} onChange={act} />
      ) : (
        <Txt color="muted" accessibilityLiveRegion="polite">{loadError ? 'This week loads when you are back online.' : 'Loading…'}</Txt>
      )}
      <View style={{ gap: spacing.sm }}>
        {alone ? <Txt color="muted">It's just you so far. A board needs at least one friend.</Txt> : null}
        <Button title="Add a friend" icon="addPerson" onPress={() => router.push('/add-friend')} />
      </View>

      <Section title="Groups" note={data.groups.length ? undefined : 'For family, a class or a team. Everyone who joins with the code is on one board.'}>
        {data.groups.map((g) => (
          <Row key={g.id} left={<Icon name="people" color={colors.accent} />} title={g.name} detail={plural(g.members, 'member')} onPress={() => router.push({ pathname: '/group/[id]', params: { id: g.id, name: g.name } })} />
        ))}
        <Row left={<Icon name="add" color={colors.accent} />} title="Start or join a group" onPress={() => router.push('/new-group')} />
      </Section>
    </Screen>
  );
}
