import DateTimePicker from '@expo/ui/community/datetime-picker';
import { useState, type ComponentRef, type Ref } from 'react';
import { TextInput, View, type TextInputProps } from 'react-native';
import { formatTime } from '@/domain/dates';
import { radius, spacing, type, useColors, useMode } from '@/theme';
import { Row } from './layout';
import { Txt } from './text';

export function Field({ label, error, hint, ref, ...props }: TextInputProps & { label: string; error?: string | null; hint?: string; ref?: Ref<ComponentRef<typeof TextInput>> }) {
  const colors = useColors();
  const [focused, setFocused] = useState(false);
  const border = error || focused ? 2 : 1;
  return (
    <View style={{ gap: spacing.xs }}>
      <Txt variant="label" color="muted">{label}</Txt>
      <TextInput
        ref={ref}
        accessibilityLabel={label}
        accessibilityHint={error ?? hint}
        placeholderTextColor={colors.muted}
        cursorColor={colors.accent}
        selectionColor={colors.accent}
        {...props}
        onFocus={(e) => {
          setFocused(true);
          props.onFocus?.(e);
        }}
        onBlur={(e) => {
          setFocused(false);
          props.onBlur?.(e);
        }}
        style={[
          type.body,
          {
            lineHeight: undefined,
            minHeight: 52,
            // The border takes its width from the padding, so text stays still when it thickens.
            paddingHorizontal: spacing.md + 2 - border,
            paddingVertical: spacing.md + 2 - border,
            color: colors.text,
            backgroundColor: colors.surface,
            borderRadius: radius.md,
            borderCurve: 'continuous',
            borderWidth: border,
            borderColor: error ? colors.danger : focused ? colors.accent : colors.outline,
          },
          props.style,
        ]}
      />
      {error ? (
        <Txt variant="small" color="danger" accessibilityLiveRegion="polite" accessibilityRole="alert">{error}</Txt>
      ) : hint ? (
        <Txt variant="small" color="muted">{hint}</Txt>
      ) : null}
    </View>
  );
}

const toDate = (time: string) => {
  const [h, m] = time.split(':').map(Number);
  return new Date(2024, 0, 1, h, m);
};
const toTime = (d: Date) => `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;

/** Android opens its clock dialog; iOS shows the compact picker in the row. */
export function TimeRow({ title, time, onChange }: { title: string; time: string; onChange: (time: string) => void }) {
  const colors = useColors();
  const mode = useMode();
  const [open, setOpen] = useState(false);
  const picker = (
    <DateTimePicker
      mode="time"
      value={toDate(time)}
      // Android's dialog puts dark digits on the accent, so there it keeps its own colours.
      accentColor={process.env.EXPO_OS === 'ios' ? colors.accent : undefined}
      themeVariant={mode}
      display={process.env.EXPO_OS === 'ios' ? 'compact' : 'clock'}
      presentation={process.env.EXPO_OS === 'ios' ? 'inline' : 'dialog'}
      onValueChange={(_, date) => {
        setOpen(false);
        onChange(toTime(date));
      }}
      onDismiss={() => setOpen(false)}
    />
  );
  if (process.env.EXPO_OS === 'ios') return <Row title={title} right={picker} />;
  return (
    <>
      <Row title={title} value={formatTime(time)} onPress={() => setOpen(true)} />
      {open ? picker : null}
    </>
  );
}
