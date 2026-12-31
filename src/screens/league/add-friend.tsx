import * as Linking from 'expo-linking';
import { useState } from 'react';
import { View } from 'react-native';
import { Button } from '@/components/button';
import { Field } from '@/components/fields';
import { Choices, Panel, Row, Screen, Section } from '@/components/layout';
import { ShareButton } from '@/components/share-button';
import { Txt } from '@/components/text';
import { share } from '@/data/share';
import { api } from '@/league/api';
import { config } from '@/league/config';
import { dialPrefix } from '@/league/dial-code';
import { useLeague } from '@/league/store';
import { useAction } from '@/league/use-action';
import { spacing } from '@/theme';

export const spaced = (code: string) => `${code.slice(0, 4)} ${code.slice(4)}`;

export function AddFriend() {
  const data = useLeague((s) => s.data);
  const change = useLeague((s) => s.run);
  const [kind, setKind] = useState<'email' | 'phone'>('email');
  const [contact, setContact] = useState('');
  const [code, setCode] = useState('');
  const [note, setNote] = useState<string | null>(null);
  const [invited, setInvited] = useState('');
  const invite = useAction();
  const byCode = useAction();
  const other = useAction();
  if (!data?.me) return null;

  const mine = spaced(data.me.code);
  // Without text-message sign-in nobody can prove a number is theirs, so a request to it would never arrive.
  const textOnly = kind === 'phone' && !config.phoneSignIn;
  const validPhone = /^\+[1-9]\d{7,14}$/.test(contact.replace(/[\s().-]/g, ''));
  const message = `Join me on Habit League. In the app, open League, then Add a friend, and enter my code: ${mine}`;

  const send = () => void invite.run('invite', async () => {
    setNote(null);
    const to = contact.trim();
    await change(() => api.invite(kind, to));
    setInvited(to);
    setContact(kind === 'phone' ? dialPrefix() : '');
    setNote(`Request saved. If ${to} is or becomes a member, they'll see your request in their League tab. Send them your code too, so they know.`);
  });
  const add = () => void byCode.run('code', async () => {
    setNote(null);
    const person = await change(() => api.addByCode(code));
    setCode('');
    setNote(`You and ${person.name} are now friends.`);
  });
  const text = (friend: string) => {
    const to = friend.includes('@') ? `mailto:${friend}?subject=${encodeURIComponent('Habit League')}&` : `sms:${friend.replace(/[\s().-]/g, '')}?`;
    // Phones without a mail or SMS app still get the share sheet.
    Linking.openURL(`${to}body=${encodeURIComponent(message)}`).catch(() => share(message));
  };

  return (
    <Screen>
      <Panel>
        <Txt variant="label" color="muted">Your friend code</Txt>
        <Txt variant="score" selectable accessibilityLabel={`Your friend code: ${data.me.code.split('').join(' ')}`}>{mine}</Txt>
        <Txt variant="small" color="muted">Anyone who enters it becomes your friend straight away.</Txt>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm }}>
          <ShareButton title="Share code" message={message} style={{ flexGrow: 1 }} />
          <Button title="New code" variant="secondary" hint="Your old code stops working" loading={other.busy === 'new'} onPress={() => void other.run('new', () => change(() => api.newFriendCode()))} />
        </View>
        {other.error ? <Txt color="danger" accessibilityRole="alert">{other.error}</Txt> : null}
      </Panel>

      {note ? (
        <Panel tone="accentSoft">
          <Txt accessibilityLiveRegion="polite">{note}</Txt>
          {note.startsWith('Request') ? <Button title={invited.includes('@') ? 'Email my code' : 'Text my code'} variant="secondary" onPress={() => text(invited)} /> : null}
        </Panel>
      ) : null}

      <View style={{ gap: spacing.md }}>
        <Txt variant="heading" accessibilityRole="header">Add by email or phone</Txt>
        <Choices label="Add by" value={kind} onChange={(k) => { setKind(k); setContact(k === 'phone' ? dialPrefix() : ''); setNote(null); invite.setError(null); }} options={[{ value: 'email', label: 'Email' }, { value: 'phone', label: 'Phone' }]} />
        <Field
          key={kind}
          label={kind === 'email' ? "Friend's email" : "Friend's phone number"}
          value={contact}
          onChangeText={setContact}
          keyboardType={kind === 'email' ? 'email-address' : 'phone-pad'}
          autoCapitalize="none"
          autoCorrect={false}
          autoComplete="off"
          error={invite.error}
          hint={textOnly ? 'Include the country code, like +91. This opens your messages with your code ready to send, and you become friends when they enter it.' : kind === 'phone' ? 'Include the country code, like +91.' : undefined}
        />
        {textOnly ? (
          <Button title="Text them my code" disabled={!validPhone} onPress={() => text(contact)} />
        ) : (
          <Button title="Send request" disabled={contact.trim().length < 5} loading={invite.busy === 'invite'} onPress={send} />
        )}
      </View>

      <View style={{ gap: spacing.md }}>
        <Txt variant="heading" accessibilityRole="header">Have a friend's code?</Txt>
        <Field label="Friend's code" value={code} onChangeText={setCode} autoCapitalize="characters" autoCorrect={false} autoComplete="off" maxLength={12} error={byCode.error} />
        <Button title="Add friend" variant="secondary" disabled={code.replace(/\W/g, '').length < 8} loading={byCode.busy === 'code'} onPress={add} />
      </View>

      <Section title="Waiting for an answer" note="Requests are removed after 60 days. We store a scrambled version of the email or number, not the original.">
        {data.sent.map((s) => (
          <Row key={s.id} title={s.hint} right={<Button title="Cancel" variant="plain" onPress={() => void other.run(s.id, () => change(() => api.cancelInvite(s.id)))} />} />
        ))}
      </Section>
    </Screen>
  );
}
