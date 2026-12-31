import { useId, useState } from 'react';
import { View, type AlertButton } from 'react-native';
import { create } from 'zustand';
import { spacing } from '@/theme';
import { Button } from './button';
import { TopLayer } from './top-layer.web';
import { Txt } from './text';

type Question = { title: string; message: string; buttons: AlertButton[] };
const useQuestion = create<{ question: Question | null }>(() => ({ question: null }));

/** React Native's own Alert does nothing in a browser. */
export const ask = (title: string, message: string, buttons: AlertButton[] = [{ text: 'OK' }]) =>
  useQuestion.setState({ question: { title, message, buttons } });

export function Dialogs() {
  const question = useQuestion((s) => s.question);
  return question ? <Dialog key={question.title} {...question} /> : null;
}

function Dialog({ title, message, buttons }: Question) {
  const id = useId();
  const [closing, setClosing] = useState(false);
  const answer = (button?: AlertButton) => {
    if (closing) return;
    setClosing(true);
    useQuestion.setState({ question: null });
    button?.onPress?.();
  };
  return (
    <TopLayer labelledBy={`${id}t`} describedBy={`${id}m`} role="alertdialog" onClose={() => answer(buttons.find((b) => b.style === 'cancel') ?? (buttons.length === 1 ? buttons[0] : undefined))}>
      <View style={{ padding: spacing.xl, gap: spacing.lg }}>
        <View style={{ gap: spacing.sm }}>
          <Txt nativeID={`${id}t`} variant="title" accessibilityRole="header">{title}</Txt>
          <Txt nativeID={`${id}m`} color="muted">{message}</Txt>
        </View>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'flex-end', gap: spacing.sm }}>
          {buttons.map((b) => (
            <Button key={b.text} title={b.text ?? 'OK'} variant={b.style === 'cancel' ? 'secondary' : b.style === 'destructive' ? 'danger' : 'primary'} onPress={() => answer(b)} />
          ))}
        </View>
      </View>
    </TopLayer>
  );
}
