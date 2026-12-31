import { useLocalSearchParams } from 'expo-router';
import { LogSheet } from '@/screens/log-sheet';

export default function LogRoute() {
  const { habit, date, ask } = useLocalSearchParams<{ habit: string; date: string; ask?: string }>();
  return <LogSheet id={habit} date={date} ask={ask === '1'} />;
}
