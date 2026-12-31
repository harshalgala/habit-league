import { View } from 'react-native';
import { useColors } from '@/theme';
import { Icon } from './icon';

export type MarkState = 'tiny' | 'normal' | 'stretch' | 'missed' | 'off' | 'open' | 'none';

/**
 * The app's one symbol for a check-in. The shape says what happened, so colour is never the only clue:
 * a dot for tiny, a filled tick for normal, a tick with a second ring for stretch.
 */
export function Mark({ state, size = 32 }: { state: MarkState; size?: number }) {
  const colors = useColors();
  const filled = state === 'normal' || state === 'stretch';
  const line = Math.max(2, Math.round(size / 14));
  const inner = state === 'stretch' ? size - line * 4 : size;
  const ring = state === 'none' ? colors.line : state === 'tiny' ? colors.accent : colors.outline;
  return (
    <View
      style={{
        width: size,
        height: size,
        borderRadius: size,
        alignItems: 'center',
        justifyContent: 'center',
        borderWidth: state === 'stretch' ? line : 0,
        borderColor: colors.accent,
      }}>
      <View
        style={{
          width: inner,
          height: inner,
          borderRadius: size,
          alignItems: 'center',
          justifyContent: 'center',
          borderWidth: filled ? 0 : line,
          borderColor: ring,
          backgroundColor: filled ? colors.accent : undefined,
        }}>
        {filled ? <Icon name="check" size={inner * 0.68} color={colors.onAccent} /> : null}
        {state === 'tiny' ? (
          <View style={{ width: size * 0.44, height: size * 0.44, borderRadius: size, backgroundColor: colors.accent }} />
        ) : null}
        {state === 'missed' ? <Icon name="dash" size={size * 0.6} color={colors.muted} /> : null}
        {state === 'off' ? <Icon name="moon" size={size * 0.5} color={colors.muted} /> : null}
      </View>
    </View>
  );
}
