import { Children, Fragment, type ReactNode } from 'react';
import { Pressable, StyleSheet, Switch, View, type StyleProp, type ViewStyle } from 'react-native';
import { KeyboardAwareScrollView } from 'react-native-keyboard-controller';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { radius, spacing, TOUCH, useColors } from '@/theme';
import { Icon } from './icon';
import { Txt } from './text';

export function Screen({ children, refresh }: { children: ReactNode; refresh?: React.ReactElement<any> }) {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  return (
    <KeyboardAwareScrollView
      style={{ flex: 1, backgroundColor: colors.background }}
      contentInsetAdjustmentBehavior="automatic"
      keyboardShouldPersistTaps="handled"
      bottomOffset={spacing.xl}
      refreshControl={refresh}
      contentContainerStyle={{
        padding: spacing.lg,
        gap: spacing.xl,
        paddingBottom: spacing.xxl + insets.bottom,
        // Keeps lines readable on tablets and unfolded phones.
        width: '100%',
        maxWidth: 640,
        alignSelf: 'center',
      }}>
      {children}
    </KeyboardAwareScrollView>
  );
}

/** A titled group. Rows share one surface and are split by hairlines. */
export function Section({ title, note, children, action }: { title?: string; note?: string; children: ReactNode; action?: ReactNode }) {
  const colors = useColors();
  const rows = Children.toArray(children);
  if (!rows.length) return null;
  return (
    <View style={{ gap: spacing.sm }}>
      {title ? (
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: spacing.xs }}>
          <Txt variant="label" color="muted" accessibilityRole="header" style={{ flexShrink: 1 }}>
            {title}
          </Txt>
          {action}
        </View>
      ) : null}
      <View style={{ backgroundColor: colors.surface, borderRadius: radius.lg, borderCurve: 'continuous', overflow: 'hidden' }}>
        {rows.map((row, i) => (
          <Fragment key={i}>
            {i ? <View style={{ height: StyleSheet.hairlineWidth, backgroundColor: colors.line, marginLeft: spacing.lg }} /> : null}
            {row}
          </Fragment>
        ))}
      </View>
      {note ? (
        <Txt variant="small" color="muted" style={{ paddingHorizontal: spacing.xs }}>
          {note}
        </Txt>
      ) : null}
    </View>
  );
}

/** Loose content on the same surface as a Section. */
export function Panel({ children, tone = 'surface', style }: { children: ReactNode; tone?: 'surface' | 'accentSoft'; style?: StyleProp<ViewStyle> }) {
  const colors = useColors();
  return (
    <View style={[{ backgroundColor: colors[tone], borderRadius: radius.lg, borderCurve: 'continuous', padding: spacing.lg, gap: spacing.md }, style]}>
      {children}
    </View>
  );
}

type RowProps = {
  title: string;
  detail?: string;
  value?: string;
  left?: ReactNode;
  right?: ReactNode;
  onPress?: () => void;
  danger?: boolean;
  label?: string;
};

export function Row({ title, detail, value, left, right, onPress, danger, label }: RowProps) {
  const colors = useColors();
  const body = (
    <>
      {left}
      <View style={{ flex: 1, gap: 2 }}>
        <Txt color={danger ? 'danger' : 'text'}>{title}</Txt>
        {detail ? <Txt variant="small" color="muted">{detail}</Txt> : null}
      </View>
      {value ? <Txt color="muted" style={{ flexShrink: 1, textAlign: 'right' }}>{value}</Txt> : null}
      {right !== undefined ? right : onPress && !danger ? <Icon name="forward" size={20} color={colors.muted} /> : null}
    </>
  );
  const style = {
    minHeight: 56,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  } as const;
  if (!onPress) return <View style={style}>{body}</View>;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label ?? [title, value, detail].filter(Boolean).join(', ')}
      onPress={onPress}
      style={({ pressed }) => [style, pressed && { backgroundColor: colors.sunken }]}>
      {body}
    </Pressable>
  );
}

/** The whole row is the switch, so there is one large target and one thing for a screen reader to say. */
export function SwitchRow({ title, detail, on, onChange }: { title: string; detail?: string; on: boolean; onChange: (on: boolean) => void }) {
  const colors = useColors();
  return (
    <Pressable
      accessibilityRole="switch"
      accessibilityLabel={title}
      accessibilityHint={detail}
      accessibilityState={{ checked: on }}
      onPress={() => onChange(!on)}
      style={{ minHeight: 56, paddingHorizontal: spacing.lg, paddingVertical: spacing.md, flexDirection: 'row', alignItems: 'center', gap: spacing.md }}>
      <View style={{ flex: 1, gap: 2 }}>
        <Txt>{title}</Txt>
        {detail ? <Txt variant="small" color="muted">{detail}</Txt> : null}
      </View>
      <View pointerEvents="none" importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
        <Switch value={on} trackColor={{ true: colors.accent, false: colors.outline }} thumbColor={on ? colors.onAccent : colors.surface} />
      </View>
    </Pressable>
  );
}

type Option<T> = { value: T; label: string; spoken?: string };

/** Pick one. Wraps onto more lines when the text is large. */
export function Choices<T extends string | number>({ label, options, value, onChange }: { label: string; options: Option<T>[]; value: T | null; onChange: (value: T) => void }) {
  return (
    <View accessibilityRole="radiogroup" accessibilityLabel={label} style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm }}>
      {options.map((o) => (
        <Chip key={String(o.value)} role="radio" label={o.label} spoken={o.spoken} on={o.value === value} onPress={() => onChange(o.value)} />
      ))}
    </View>
  );
}

export function Chip({ label, spoken, on, onPress, role, grow }: { label: string; spoken?: string; on?: boolean; onPress: () => void; role: 'radio' | 'checkbox' | 'button'; grow?: boolean }) {
  const colors = useColors();
  return (
    <Pressable
      accessibilityRole={role}
      accessibilityLabel={spoken ?? label}
      accessibilityState={role === 'button' ? undefined : { checked: !!on }}
      onPress={onPress}
      style={({ pressed }) => ({
        minHeight: TOUCH,
        minWidth: TOUCH,
        flexGrow: grow ? 1 : 0,
        paddingHorizontal: spacing.md,
        paddingVertical: spacing.sm,
        borderRadius: radius.md,
        borderCurve: 'continuous',
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: on ? colors.accent : colors.sunken,
        opacity: pressed ? 0.7 : 1,
      })}>
      <Txt variant="label" color={on ? 'onAccent' : 'text'} style={{ textAlign: 'center' }}>
        {label}
      </Txt>
    </Pressable>
  );
}
