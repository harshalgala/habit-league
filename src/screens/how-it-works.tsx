import { View } from 'react-native';
import { Panel, Row, Screen, Section } from '@/components/layout';
import { Mark } from '@/components/mark';
import { Txt } from '@/components/text';
import { spacing } from '@/theme';

function Part({ title, children }: { title: string; children: string }) {
  return (
    <View style={{ gap: spacing.xs }}>
      <Txt variant="heading" accessibilityRole="header">{title}</Txt>
      <Txt color="muted">{children}</Txt>
    </View>
  );
}

export function HowItWorks() {
  return (
    <Screen>
      <Section title="What the marks mean">
        <Row left={<Mark state="tiny" />} title="Tiny" detail="Keeps your streak. Half credit in the league." />
        <Row left={<Mark state="normal" />} title="Normal" detail="Full credit." />
        <Row left={<Mark state="stretch" />} title="Stretch" detail="A quarter extra, so a big day can make up for a missed one." />
        <Row left={<Mark state="missed" />} title="Not done" detail="Ends a streak. The next check-in starts your comeback." />
        <Row left={<Mark state="off" />} title="Day off" detail="Keeps your streak as it is. In the league it still counts as planned." />
      </Section>
      <Panel style={{ gap: spacing.lg }}>
        <Part title="Streak">The planned days you kept in a row, at any size. For habits you do a few times a week, it counts weeks.</Part>
        <Part title="Comeback score">Come back at the next chance after a miss and you get 100. Each extra miss in a row takes 20 off. The score is the average of your comebacks over 90 days, so one bad day never wipes out months of good ones.</Part>
        <Part title="Weekly score">How much of your own plan you completed since Monday, from 0 to 100. Someone with 2 habits and someone with 10 compete on equal terms. You need at least 3 planned check-ins in a week to be ranked.</Part>
        <Part title="Suggestions">When a habit is missed 3 times for the same reason within 4 weeks, the app suggests one change. Nothing changes unless you accept it.</Part>
      </Panel>
    </Screen>
  );
}
