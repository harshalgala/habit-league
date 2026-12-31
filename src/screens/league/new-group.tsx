import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { Button } from '@/components/button';
import { Field } from '@/components/fields';
import { Screen } from '@/components/layout';
import { Txt } from '@/components/text';
import { api } from '@/league/api';
import { useLeague } from '@/league/store';
import { useAction } from '@/league/use-action';
import { spacing } from '@/theme';

export function NewGroup() {
  const change = useLeague((s) => s.run);
  const [name, setName] = useState('');
  const [code, setCode] = useState('');
  const start = useAction();
  const join = useAction();
  const open = (id: string) => router.replace({ pathname: '/group/[id]', params: { id } });
  return (
    <Screen>
      <View style={{ gap: spacing.md }}>
        <Txt variant="heading" accessibilityRole="header">Join with a code</Txt>
        <Field label="Group code" value={code} onChangeText={setCode} autoCapitalize="characters" autoCorrect={false} autoComplete="off" maxLength={12} error={join.error} />
        <Button title="Join group" disabled={code.replace(/\W/g, '').length < 8} loading={!!join.busy} onPress={() => void join.run('join', async () => open(await change(() => api.joinGroup(code))))} />
      </View>
      <View style={{ gap: spacing.md }}>
        <Txt variant="heading" accessibilityRole="header">Start a new one</Txt>
        <Field label="Group name" value={name} onChangeText={setName} placeholder="Morning crew" maxLength={40} error={start.error} hint="Up to 50 people. You get a code to share." />
        <Button title="Start group" variant="secondary" disabled={!name.trim()} loading={!!start.busy} onPress={() => void start.run('start', async () => open(await change(() => api.createGroup(name))))} />
      </View>
    </Screen>
  );
}
