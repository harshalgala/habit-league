import type { ReactNode } from 'react';
import { ScrollView, type ScrollViewProps } from 'react-native';

/** Browsers keep the focused field in view by themselves. */
export const ScrollArea = ({ bottomOffset, ...props }: ScrollViewProps & { bottomOffset?: number }) => <ScrollView {...props} />;
export const KeyboardProvider = ({ children }: { children: ReactNode }) => children;
