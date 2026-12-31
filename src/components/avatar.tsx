import { View } from 'react-native';
import { avatarColors } from '@/theme';
import { Txt } from './text';

export function Avatar({ name, color, size = 40 }: { name: string; color: number; size?: number }) {
  const letters = name.split(/\s+/).slice(0, 2).map((w) => [...w][0] ?? '').join('').toUpperCase();
  return (
    <View
      importantForAccessibility="no-hide-descendants"
      accessibilityElementsHidden
      style={{ width: size, height: size, borderRadius: size, backgroundColor: avatarColors[color] ?? avatarColors[0], alignItems: 'center', justifyContent: 'center' }}>
      <Txt variant="label" allowFontScaling={false} style={{ color: '#FFFFFF', fontSize: size * 0.38, lineHeight: size * 0.5 }}>{letters}</Txt>
    </View>
  );
}
