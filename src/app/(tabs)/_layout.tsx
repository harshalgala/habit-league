import { NativeTabs } from 'expo-router/native-tabs';
import { useLeague } from '@/league/store';
import { useColors } from '@/theme';

export default function TabsLayout() {
  const colors = useColors();
  const requests = useLeague((s) => s.data?.requests.length ?? 0);
  return (
    <NativeTabs
      backgroundColor={colors.surface}
      indicatorColor={colors.accentSoft}
      iconColor={{ default: colors.muted, selected: colors.accent }}
      labelStyle={{ default: { color: colors.muted }, selected: { color: colors.text } }}>
      <NativeTabs.Trigger name="(today)">
        <NativeTabs.Trigger.Icon sf="checkmark.circle.fill" md="check_circle" />
        <NativeTabs.Trigger.Label>Today</NativeTabs.Trigger.Label>
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="progress">
        <NativeTabs.Trigger.Icon sf="chart.bar.fill" md="bar_chart" />
        <NativeTabs.Trigger.Label>Progress</NativeTabs.Trigger.Label>
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="league">
        <NativeTabs.Trigger.Icon sf="trophy.fill" md="trophy" />
        <NativeTabs.Trigger.Label>League</NativeTabs.Trigger.Label>
        {requests ? <NativeTabs.Trigger.Badge>{String(requests)}</NativeTabs.Trigger.Badge> : null}
      </NativeTabs.Trigger>
    </NativeTabs>
  );
}
