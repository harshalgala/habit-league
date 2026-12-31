import { router } from 'expo-router';
import { useState } from 'react';
import { Alert, View } from 'react-native';
import { Avatar } from '@/components/avatar';
import { Row, Section } from '@/components/layout';
import { Txt } from '@/components/text';
import { api } from '@/league/api';
import { useLeague } from '@/league/store';
import { useAction } from '@/league/use-action';
import { spacing, useColors } from '@/theme';

const REPORTS = ['Offensive name', 'Harassment', 'Pretending to be someone else'];

export function PersonSheet({ id, name, color, group }: { id: string; name: string; color: number; group?: string }) {
  const colors = useColors();
  const { data, run: change } = useLeague();
  const { error, run } = useAction();
  const [reporting, setReporting] = useState(false);
  const [thanks, setThanks] = useState(false);
  const friend = data?.board.some((r) => r.id === id);

  const confirm = (title: string, detail: string, label: string, work: () => Promise<unknown>) =>
    Alert.alert(title, detail, [
      { text: 'Cancel', style: 'cancel' },
      { text: label, style: 'destructive', onPress: () => void run('do', () => change(work)).then((ok) => ok && router.back()) },
    ]);

  return (
    <View style={{ padding: spacing.lg, paddingTop: spacing.xl, paddingBottom: spacing.xxl, gap: spacing.lg, backgroundColor: colors.background }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.md }}>
        <Avatar name={name} color={color} size={48} />
        <Txt variant="title" accessibilityRole="header" style={{ flex: 1 }}>{name}</Txt>
      </View>
      {error ? <Txt color="danger" accessibilityRole="alert">{error}</Txt> : null}
      <Section>
        {friend ? (
          <Row title="Remove friend" right={null} onPress={() => confirm(`Remove ${name}?`, "You'll disappear from each other's board. They aren't told.", 'Remove', () => api.removeFriend(id))} />
        ) : null}
        {group ? (
          <Row title="Remove from group" right={null} onPress={() => confirm(`Remove ${name} from the group?`, 'The group code changes too, so they need a new one to return.', 'Remove', () => api.removeMember(group, id))} />
        ) : null}
        <Row title="Block" detail="You won't see each other anywhere in the app" right={null} onPress={() => confirm(`Block ${name}?`, 'You can undo this in Settings.', 'Block', () => api.block(id))} />
        <Row title={thanks ? 'Reported. Thank you.' : 'Report'} right={null} onPress={thanks ? undefined : () => setReporting(true)} />
        {reporting && !thanks
          ? REPORTS.map((why) => (
              <Row key={why} title={why} label={`Report: ${why}`} onPress={() => void run('report', () => api.report(id, why)).then((ok) => ok && setThanks(true))} />
            ))
          : null}
      </Section>
    </View>
  );
}
