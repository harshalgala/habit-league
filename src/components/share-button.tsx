import { useEffect, useState } from 'react';
import type { StyleProp, ViewStyle } from 'react-native';
import { share } from '@/data/share';
import { Button } from './button';

/** Opens the share sheet. On a computer, which has none, it copies the message and says so. */
export function ShareButton({ title, message, style }: { title: string; message: string; style?: StyleProp<ViewStyle> }) {
  const [copied, setCopied] = useState(false);
  useEffect(() => {
    if (!copied) return;
    const timer = setTimeout(() => setCopied(false), 3000);
    return () => clearTimeout(timer);
  }, [copied]);
  return <Button title={copied ? 'Copied. Now paste it to them.' : title} icon={copied ? 'check' : 'share'} style={style} onPress={() => void share(message).then(setCopied).catch(() => {})} />;
}
