import { View } from 'react-native';
import { radius, useColors } from '@/theme';

/** React Native's web switch is a second control inside the row, so the keyboard would stop on it too. */
export function Toggle({ on }: { on: boolean }) {
  const colors = useColors();
  return (
    <View style={{ width: 44, height: 26, padding: 3, borderRadius: radius.full, backgroundColor: on ? colors.accent : colors.outline, alignItems: on ? 'flex-end' : 'flex-start' }}>
      <View style={{ width: 20, height: 20, borderRadius: radius.full, backgroundColor: on ? colors.onAccent : colors.surface }} />
    </View>
  );
}
