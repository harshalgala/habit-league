import { Text, type TextProps } from 'react-native';
import { type, useColors, type Palette } from '@/theme';

type Props = TextProps & { variant?: keyof typeof type; color?: keyof Palette };

export function Txt({ variant = 'body', color = 'text', style, ...props }: Props) {
  const colors = useColors();
  // Only browsers use the level. The title in the page header is level 1.
  const level = props.accessibilityRole === 'header' ? { 'aria-level': 2 } : null;
  return <Text {...level} {...props} style={[type[variant], { color: colors[color] }, style]} />;
}
