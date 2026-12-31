import { Switch } from 'react-native';
import { useColors } from '@/theme';

/** Only the picture of a switch. The row around it is the control. */
export function Toggle({ on }: { on: boolean }) {
  const colors = useColors();
  return <Switch value={on} trackColor={{ true: colors.accent, false: colors.outline }} thumbColor={on ? colors.onAccent : colors.surface} />;
}
