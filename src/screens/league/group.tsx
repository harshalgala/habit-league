import { router, Stack } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { RefreshControl, View } from 'react-native';
import { ask } from '@/components/ask';
import { Button } from '@/components/button';
import { goBack } from '@/components/go-back';
import { Choices, Panel, Row, Screen, Section } from '@/components/layout';
import { ShareButton } from '@/components/share-button';
import { Txt } from '@/components/text';
import { useHabits } from '@/data/habits';
import { addDays, weekStart } from '@/domain/dates';
import { api, type Group as Data } from '@/league/api';
import { useLeague } from '@/league/store';
import { useAction } from '@/league/use-action';
import { spacing, useColors } from '@/theme';
import { spaced } from './add-friend';
import { Board } from './board';

export function Group({ id, name }: { id: string; name?: string }) {
  const colors = useColors();
  const today = useHabits((s) => s.today);
  const league = useLeague((s) => s.data);
  const [view, setView] = useState<'this' | 'last'>('this');
  const [shown, setShown] = useState<{ data: Data; week: string } | null>(null);
  const { busy, error, run } = useAction();
  const week = addDays(weekStart(today), view === 'this' ? 0 : -7);

  // `league` changes after every edit elsewhere, such as removing or blocking someone from this board.
  const load = useCallback(() => run('load', async () => setShown({ data: await api.group(id, week), week })), [id, week]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => void load(), [load, league]);

  const data = shown?.data;
  const title = <Stack.Screen options={{ title: data?.name ?? name ?? 'Group' }} />;
  if (!data || !league?.me)
    return (
      <Screen>
        {title}
        {error ? (
          <Panel>
            <Txt accessibilityRole="alert">{error}</Txt>
            <Button title="Try again" onPress={() => void load()} />
          </Panel>
        ) : (
          <Txt color="muted" accessibilityLiveRegion="polite">Loading…</Txt>
        )}
      </Screen>
    );

  const message = `Join our group "${data.name}" on Habit League. In the app, open League, then Start or join a group, and enter: ${spaced(data.code)}`;
  const leave = () =>
    ask(`Leave ${data.name}?`, data.mine && data.board.length > 1 ? 'You run this group. The longest-standing member takes over.' : 'You can come back with the group code.', [
      { text: 'Stay', style: 'cancel' },
      { text: 'Leave', style: 'destructive', onPress: () => void run('leave', async () => {
        await api.leaveGroup(id);
        goBack();
        await useLeague.getState().refresh();
      }) },
    ]);

  return (
    <Screen refresh={<RefreshControl refreshing={busy === 'load' && shown.week === week} onRefresh={() => void load()} colors={[colors.accent]} tintColor={colors.accent} progressBackgroundColor={colors.surface} />}>
      {title}
      {error ? <Txt color="danger" accessibilityRole="alert">{error}</Txt> : null}
      <Choices label="Week" value={view} onChange={setView} options={[{ value: 'this', label: 'This week' }, { value: 'last', label: 'Last week' }]} />
      {shown.week === week ? (
        <Board
          title={`${data.board.length} in this group`}
          rows={data.board}
          me={league.me.id}
          live={view === 'this'}
          group={{ id, mine: data.mine }}
          onChange={(work) => void run('cheer', async () => {
            await work();
            setShown({ data: await api.group(id, week), week });
          })}
        />
      ) : (
        <Txt color="muted">Loading…</Txt>
      )}
      <Panel>
        <Txt variant="label" color="muted">Group code</Txt>
        <Txt variant="score" selectable accessibilityLabel={`Group code: ${data.code.split('').join(' ')}`}>{spaced(data.code)}</Txt>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm }}>
          <ShareButton title="Invite people" message={message} style={{ flexGrow: 1 }} />
          {data.mine ? (
            <Button title="New code" variant="secondary" hint="The old code stops working" loading={busy === 'code'} onPress={() => void run('code', async () => {
              await api.newGroupCode(id);
              setShown({ data: await api.group(id, week), week });
            })} />
          ) : null}
        </View>
      </Panel>
      <Section>
        <Row title="Leave group" danger onPress={leave} />
      </Section>
    </Screen>
  );
}
