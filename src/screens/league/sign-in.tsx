import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { Button } from '@/components/button';
import { Field } from '@/components/fields';
import { Choices, Screen } from '@/components/layout';
import { Txt } from '@/components/text';
import { api } from '@/league/api';
import { config } from '@/league/config';
import { dialPrefix } from '@/league/dial-code';
import { useAction } from '@/league/use-action';
import { spacing } from '@/theme';

/** Signing in and signing up are the same thing: a code sent to an email or phone. No password to forget. */
export function SignIn() {
  const [kind, setKind] = useState<'email' | 'phone'>('email');
  const [value, setValue] = useState('');
  const [sentTo, setSentTo] = useState<string | null>(null);
  const [code, setCode] = useState('');
  const { busy, error, setError, run } = useAction();

  const clean = kind === 'email' ? value.trim().toLowerCase() : value.replace(/[\s().-]/g, '');
  const valid = kind === 'email' ? /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(clean) : /^\+[1-9]\d{7,14}$/.test(clean);

  const send = () => void run('send', async () => {
    await api.sendCode(kind, clean);
    setCode('');
    setSentTo(clean);
  });
  const verify = (token = code) => void run('verify', async () => {
    await api.verifyCode(kind, clean, token);
    router.back();
  });

  if (sentTo)
    return (
      <Screen>
        <View style={{ gap: spacing.xs }}>
          <Txt variant="title" accessibilityRole="header">Enter the code</Txt>
          <Txt color="muted">We sent a 6-digit code to {sentTo}.</Txt>
        </View>
        <Field
          label="Code"
          value={code}
          onChangeText={(text) => {
            const digits = text.replace(/\D/g, '');
            setCode(digits);
            setError(null);
            if (digits.length === 6) verify(digits);
          }}
          keyboardType="number-pad"
          textContentType="oneTimeCode"
          autoComplete="one-time-code"
          maxLength={6}
          autoFocus
          error={error}
          style={{ letterSpacing: 6, fontSize: 24 }}
        />
        <Button title="Sign in" disabled={code.length < 6} loading={busy === 'verify'} onPress={() => verify()} />
        <View style={{ gap: spacing.xs }}>
          <Button title="Send a new code" variant="plain" loading={busy === 'send'} onPress={send} />
          <Button title={kind === 'email' ? 'Use a different email' : 'Use a different number'} variant="plain" onPress={() => { setSentTo(null); setError(null); }} />
        </View>
      </Screen>
    );

  return (
    <Screen>
      <View style={{ gap: spacing.xs }}>
        <Txt variant="title" accessibilityRole="header">Join the league</Txt>
        <Txt color="muted">We'll send you a code to sign in. No password needed. Friends who know your {config.phoneSignIn ? 'email or number' : 'email'} can then add you.</Txt>
      </View>
      {config.phoneSignIn ? (
        <Choices label="Sign in with" value={kind} onChange={(k) => { setKind(k); setValue(k === 'phone' ? dialPrefix() : ''); setError(null); }} options={[{ value: 'email', label: 'Email' }, { value: 'phone', label: 'Phone' }]} />
      ) : null}
      <Field
        key={kind}
        label={kind === 'email' ? 'Email' : 'Phone number'}
        value={value}
        onChangeText={setValue}
        keyboardType={kind === 'email' ? 'email-address' : 'phone-pad'}
        autoComplete={kind === 'email' ? 'email' : 'tel'}
        autoCapitalize="none"
        autoCorrect={false}
        autoFocus
        error={error}
        hint={kind === 'phone' ? 'Include the country code, like +91.' : undefined}
        returnKeyType="send"
        onSubmitEditing={() => valid && send()}
      />
      <Button title="Send code" disabled={!valid} loading={busy === 'send'} onPress={send} />
    </Screen>
  );
}
