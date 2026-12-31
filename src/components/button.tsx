import { ActivityIndicator, Pressable, View, type StyleProp, type ViewStyle } from 'react-native';
import { radius, spacing, TOUCH, useColors } from '@/theme';
import { Icon, type IconName } from './icon';
import { Txt } from './text';

type Props = {
  title: string;
  onPress: () => void;
  variant?: 'primary' | 'secondary' | 'plain' | 'danger';
  icon?: IconName;
  loading?: boolean;
  disabled?: boolean;
  hint?: string;
  style?: StyleProp<ViewStyle>;
};

export function Button({ title, onPress, variant = 'primary', icon, loading, disabled, hint, style }: Props) {
  const colors = useColors();
  const look = {
    primary: { bg: colors.accent, fg: 'onAccent' },
    secondary: { bg: colors.accentSoft, fg: 'accent' },
    plain: { bg: undefined, fg: 'accent' },
    danger: { bg: undefined, fg: 'danger' },
  }[variant] as { bg?: string; fg: 'accent' | 'onAccent' | 'danger' };
  const blocked = disabled || loading;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={title}
      accessibilityHint={hint}
      accessibilityState={{ disabled: !!blocked, busy: !!loading }}
      disabled={blocked}
      onPress={onPress}
      style={({ pressed }) => [
        {
          minHeight: TOUCH,
          paddingHorizontal: spacing.lg,
          paddingVertical: spacing.sm,
          borderRadius: radius.md,
          borderCurve: 'continuous',
          backgroundColor: look.bg,
          alignItems: 'center',
          justifyContent: 'center',
          opacity: disabled ? 0.45 : pressed ? 0.7 : 1,
        },
        style,
      ]}>
      {loading ? (
        <ActivityIndicator color={colors[look.fg]} />
      ) : (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm }}>
          {icon ? <Icon name={icon} size={20} color={colors[look.fg]} /> : null}
          <Txt variant="heading" color={look.fg} style={{ textAlign: 'center', flexShrink: 1 }}>
            {title}
          </Txt>
        </View>
      )}
    </Pressable>
  );
}

/** `done` switches the button off without fading it and fills its background, for something that can only be done once. */
export function IconButton({ icon, label, onPress, color, disabled, done }: { icon: IconName; label: string; onPress: () => void; color?: string; disabled?: boolean; done?: boolean }) {
  const colors = useColors();
  return (
    <Pressable
      key={done ? 'done' : 'open'}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: !!(disabled || done) }}
      disabled={disabled || done}
      onPress={onPress}
      style={({ pressed }) => ({
        width: TOUCH,
        height: TOUCH,
        alignItems: 'center',
        justifyContent: 'center',
        borderRadius: TOUCH / 2,
        backgroundColor: done ? colors.accentSoft : undefined,
        opacity: disabled ? 0.35 : pressed ? 0.5 : 1,
      })}>
      <Icon name={icon} color={color} />
    </Pressable>
  );
}
