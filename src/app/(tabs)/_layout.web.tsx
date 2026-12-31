import { Tabs, TabList, TabSlot, TabTrigger, type TabTriggerSlotProps } from 'expo-router/ui';
import type { ComponentProps } from 'react';
import { Pressable, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Icon } from '@/components/icon';
import { Txt } from '@/components/text';
import { useLeague } from '@/league/store';
import { radius, spacing, TOUCH, useColors } from '@/theme';

/** Wide enough for a side menu beside the column of text. */
const WIDE = 900;

function Tab({ icon, label, wide, badge, isFocused, href, onPress, ref }: TabTriggerSlotProps & { icon: string; label: string; wide: boolean; badge?: number }) {
  const colors = useColors();
  // These two are for the browser: a real link, and which page is open.
  const link = { href, 'aria-current': isFocused ? 'page' : undefined };
  return (
    <Pressable
      ref={ref as ComponentProps<typeof Pressable>['ref']}
      {...link}
      role="link"
      accessibilityLabel={badge ? `${label}, ${badge} new` : label}
      onPress={onPress}
      style={({ pressed }) => ({
        flex: wide ? undefined : 1,
        minHeight: wide ? TOUCH : 60,
        flexDirection: wide ? 'row' : 'column',
        alignItems: 'center',
        justifyContent: wide ? 'flex-start' : 'center',
        gap: wide ? spacing.md : 2,
        paddingHorizontal: wide ? spacing.md : 0,
        borderRadius: wide ? radius.md : 0,
        backgroundColor: wide && isFocused ? colors.accentSoft : undefined,
        opacity: pressed ? 0.6 : 1,
      })}>
      <View style={{ paddingHorizontal: wide ? 0 : spacing.lg, paddingVertical: wide ? 0 : 3, borderRadius: radius.full, backgroundColor: !wide && isFocused ? colors.accentSoft : undefined }}>
        <Icon name={icon} color={isFocused ? colors.accent : colors.muted} />
        {badge && !wide ? <View style={{ position: 'absolute', top: 2, right: 10, width: 10, height: 10, borderRadius: 5, backgroundColor: colors.danger }} /> : null}
      </View>
      <Txt variant={wide ? 'heading' : 'label'} color={isFocused ? 'text' : 'muted'} style={wide ? { flex: 1 } : { fontSize: 12, lineHeight: 16 }}>{label}</Txt>
      {badge && wide ? <Txt variant="label" color="accent">{badge}</Txt> : null}
    </Pressable>
  );
}

export default function TabsLayout() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const wide = useWindowDimensions().width >= WIDE;
  const requests = useLeague((s) => s.data?.requests.length ?? 0);
  return (
    // The menu comes first for the keyboard and screen readers, and is drawn last on a phone.
    <Tabs style={{ flex: 1, flexDirection: wide ? 'row' : 'column-reverse', backgroundColor: colors.background }}>
      <TabList asChild>
        <View
          role="navigation"
          style={
            wide
              ? { flexDirection: 'column', justifyContent: 'flex-start', width: 232, gap: spacing.xs, padding: spacing.lg, paddingTop: spacing.xl, borderRightWidth: 1, borderRightColor: colors.line }
              : { flexDirection: 'row', backgroundColor: colors.surface, borderTopWidth: 1, borderTopColor: colors.line, paddingBottom: insets.bottom }
          }>
          {wide ? <Txt variant="title" style={{ paddingHorizontal: spacing.md, paddingBottom: spacing.lg }}>Habit League</Txt> : null}
          <TabTrigger name="today" href="/" asChild>
            <Tab icon="today" label="Today" wide={wide} />
          </TabTrigger>
          <TabTrigger name="progress" href="/progress" asChild>
            <Tab icon="progress" label="Progress" wide={wide} />
          </TabTrigger>
          <TabTrigger name="league" href="/league" asChild>
            <Tab icon="trophy" label="League" wide={wide} badge={requests} />
          </TabTrigger>
        </View>
      </TabList>
      <TabSlot style={{ flex: 1 }} />
    </Tabs>
  );
}
