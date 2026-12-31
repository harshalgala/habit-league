import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { Button } from '@/components/button';
import { Panel } from '@/components/layout';
import { Txt } from '@/components/text';
import { getValue, setValue } from '@/data/db';
import { exportFile } from '@/data/files';
import { useHabits } from '@/data/habits';
import { useStorage } from '@/data/storage';
import { useSync } from '@/data/sync';
import { addDays } from '@/domain/dates';
import { config } from '@/league/config';
import { useLeague } from '@/league/store';
import { spacing } from '@/theme';

/** Says once, a couple of days in, that habits kept only in a browser can disappear with its data. */
export function DeviceCard() {
  const stored = useStorage((s) => s.ok);
  const synced = useSync((s) => s.on);
  const signedIn = useLeague((s) => s.signedIn);
  const { habits, today } = useHabits();
  const [seen, setSeen] = useState(() => !!getValue('safeSeen'));
  const close = () => {
    setValue('safeSeen', true);
    setSeen(true);
  };

  if (!stored)
    return (
      <Panel>
        <Txt variant="heading" accessibilityRole="header">This browser isn't saving your habits</Txt>
        <Txt color="muted">Storage is blocked or full, often because of a private window. What you log here is gone when you close the page.</Txt>
        <Button title="Save a backup file" variant="secondary" onPress={() => void exportFile()} />
      </Panel>
    );
  if (seen || synced || !habits.some((h) => h.createdOn <= addDays(today, -2))) return null;
  return (
    <Panel>
      <View style={{ gap: 2 }}>
        <Txt variant="heading" accessibilityRole="header">Your habits are only in this browser</Txt>
        <Txt color="muted">
          Clearing the browser's data would erase them. {config.enabled ? 'Keep them in your account too, and you can also open them on your phone.' : 'A backup file keeps them safe.'}
        </Txt>
      </View>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm }}>
        <Button
          title={!config.enabled ? 'Save a backup file' : signedIn ? 'Open Settings' : 'Sign in'}
          style={{ flexGrow: 1 }}
          onPress={() => {
            if (config.enabled) return router.push(signedIn ? '/settings' : '/sign-in');
            void exportFile();
            close();
          }}
        />
        <Button title="Not now" variant="plain" onPress={close} />
      </View>
    </Panel>
  );
}
