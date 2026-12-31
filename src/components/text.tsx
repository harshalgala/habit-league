import { Text, type TextProps } from 'react-native';
import { type, useColors, type Palette } from '@/theme';

type Props = TextProps & { variant?: keyof typeof type; color?: keyof Palette };

export function Txt({ variant = 'body', color = 'text', style, ...props }: Props) {
  const colors = useColors();
  return <Text {...props} style={[type[variant], { color: colors[color] }, style]} />;
}
