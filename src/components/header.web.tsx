import { useIsFocused } from 'expo-router';
import { useEffect, type ReactNode } from 'react';
import { View } from 'react-native';
import { spacing, TOUCH, useColors } from '@/theme';
import { IconButton } from './button';
import { goBack } from './go-back';
import { COLUMN } from './layout';
import { Txt } from './text';

type HeaderProps = { back?: unknown; options: { title?: string; headerRight?: (props: object) => ReactNode } };

function Header({ back, options }: HeaderProps) {
  const colors = useColors();
  const focused = useIsFocused();
  useEffect(() => {
    if (focused) document.title = options.title ? `${options.title} · Habit League` : 'Habit League';
  }, [focused, options.title]);
  return (
    <View role="banner" style={{ backgroundColor: colors.background, paddingTop: spacing.sm }}>
      <View style={{ width: '100%', maxWidth: COLUMN, alignSelf: 'center', minHeight: 56, paddingHorizontal: spacing.lg, flexDirection: 'row', alignItems: 'center', gap: spacing.xs }}>
        {back ? (
          <View style={{ marginLeft: -(TOUCH - 24) / 2 }}>
            <IconButton icon="back" label="Back" onPress={goBack} />
          </View>
        ) : null}
        <View style={{ flex: 1 }}>{options.title ? <Txt variant="title" accessibilityRole="header" {...{ 'aria-level': 1 }} style={{ fontSize: 28, lineHeight: 34 }}>{options.title}</Txt> : null}</View>
        <View style={{ marginRight: -(TOUCH - 24) / 2 }}>{options.headerRight?.({})}</View>
      </View>
    </View>
  );
}

export const headerOptions = (_size: number) => ({ header: (props: object) => <Header {...(props as HeaderProps)} /> });
