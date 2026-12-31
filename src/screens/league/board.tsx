import { router } from 'expo-router';
import { Pressable, View } from 'react-native';
import { Avatar } from '@/components/avatar';
import { IconButton } from '@/components/button';
import { Section } from '@/components/layout';
import { Txt } from '@/components/text';
import { haptics } from '@/data/haptics';
import { api } from '@/league/api';
import { rank, type BoardRow, type Ranked } from '@/league/rank';
import { radius, spacing, useColors } from '@/theme';

type Props = { rows: BoardRow[]; me: string; title: string; live: boolean; onChange: (work: () => Promise<unknown>) => void; group?: { id: string; mine: boolean } };

function Place({ place }: { place: number | null }) {
  const colors = useColors();
  const first = place === 1;
  return (
    // The key makes a new view when first place changes hands: Android drops the rounded corners of one that gains a background later.
    <View key={first ? 'first' : 'other'} style={{ minWidth: 32, minHeight: 32, borderRadius: radius.sm, borderCurve: 'continuous', alignItems: 'center', justifyContent: 'center', backgroundColor: first ? colors.gold : undefined }}>
      <Txt variant="title" color={first ? 'onGold' : 'muted'} maxFontSizeMultiplier={1.2}>{place ?? '–'}</Txt>
    </View>
  );
}

function BoardLine({ row, me, live, onChange, group }: { row: Ranked } & Omit<Props, 'rows' | 'title'>) {
  const colors = useColors();
  const mine = row.id === me;
  const name = mine ? 'You' : row.name;
  const facts = row.place === null
    ? [row.planned ? 'Fewer than 3 check-ins planned' : live ? 'No check-ins yet' : 'No check-ins']
    : [`${row.done} of ${row.planned} done`, [row.streak > 1 ? `streak\u00a0${row.streak}` : null, row.comeback !== null ? `comeback\u00a0${row.comeback}` : null].filter(Boolean).join(' · ')].filter(Boolean);
  const place = row.place === null ? 'Not ranked' : `Place ${row.place}`;
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', paddingRight: mine || !live ? 0 : spacing.sm, backgroundColor: mine ? colors.accentSoft : undefined }}>
      <Pressable
        disabled={mine}
        accessibilityRole={mine ? undefined : 'button'}
        accessibilityLabel={`${place}, ${name}, score ${row.score}, ${facts.join(', ')}`}
        onPress={() => router.push({ pathname: '/person', params: { id: row.id, name: row.name, color: row.color, group: group?.mine ? group.id : '' } })}
        style={({ pressed }) => ({ flex: 1, minHeight: 68, paddingLeft: spacing.md, paddingRight: mine || !live ? spacing.lg : spacing.sm, paddingVertical: spacing.md, flexDirection: 'row', alignItems: 'center', gap: spacing.md, opacity: pressed ? 0.6 : 1 })}>
        <Place place={row.place} />
        <Avatar name={row.name} color={row.color} />
        <View style={{ flex: 1 }}>
          <Txt variant="heading">{name}</Txt>
          {facts.map((fact) => <Txt key={fact} variant="small" color="muted">{fact}</Txt>)}
        </View>
        <Txt variant="number" color={row.place === null ? 'muted' : 'text'} maxFontSizeMultiplier={1.5}>{row.score}</Txt>
      </Pressable>
      {mine || !live ? null : (
        <IconButton
          icon={row.cheered ? 'cheered' : 'cheer'}
          label={row.cheered ? `You cheered ${row.name} today` : `Cheer ${row.name}`}
          color={row.cheered ? colors.accent : colors.muted}
          done={row.cheered}
          onPress={() => {
            haptics.success();
            onChange(() => api.cheer(row.id));
          }}
        />
      )}
    </View>
  );
}

export function Board({ rows, title, ...rest }: Props) {
  return (
    <Section title={title}>
      {rank(rows).map((row) => (
        <BoardLine key={row.id} row={row} {...rest} />
      ))}
    </Section>
  );
}
