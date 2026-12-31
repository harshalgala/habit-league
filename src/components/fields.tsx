import { useState, type ComponentRef, type Ref } from 'react';
import { TextInput, View, type TextInputProps } from 'react-native';
import { radius, spacing, type, useColors } from '@/theme';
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
