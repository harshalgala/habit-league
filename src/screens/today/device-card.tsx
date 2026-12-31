import { useEffect, useState } from 'react';
import { Linking, View } from 'react-native';
import { ask } from '@/components/ask';
import { Button } from '@/components/button';
import { Panel } from '@/components/layout';
import { Txt } from '@/components/text';
import { getValue, setValue } from '@/data/db';
import { resyncReminders } from '@/data/effects';
import { useHabits } from '@/data/habits';
import { askToNotify, mayNotify } from '@/data/notifications';
import { spacing } from '@/theme';

/** A reminder set on the web, or restored from a file, arrives on a phone that was never asked to allow it. */
export function DeviceCard() {
  const wanted = useHabits((s) => s.habits.some((h) => h.reminder && !h.archivedOn));
  const [blocked, setBlocked] = useState(false);
  const [seen, setSeen] = useState(() => !!getValue('remindersDeclined'));
  useEffect(() => {
    if (wanted) void mayNotify().then((ok) => setBlocked(!ok)).catch(() => {});
  }, [wanted]);
  if (!wanted || !blocked || seen) return null;

  const allow = async () => {
    if (await askToNotify()) {
      setBlocked(false);
      return resyncReminders();
    }
    ask('Notifications are off', 'Turn them on for Habit League in your phone settings to get reminders.', [
      { text: 'Not now', style: 'cancel' },
      { text: 'Open settings', onPress: () => void Linking.openSettings() },
    ]);
  };
  return (
    <Panel>
      <View style={{ gap: 2 }}>
        <Txt variant="heading" accessibilityRole="header">Get reminders on this phone?</Txt>
        <Txt color="muted">Some of your habits have a reminder, but this phone isn't allowed to show it yet.</Txt>
      </View>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm }}>
        <Button title="Allow reminders" style={{ flexGrow: 1 }} onPress={() => void allow().catch(() => {})} />
        <Button
          title="No thanks"
          variant="plain"
          onPress={() => {
            setValue('remindersDeclined', true);
            setSeen(true);
          }}
        />
      </View>
    </Panel>
  );
}
