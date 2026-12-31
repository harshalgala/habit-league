import { useLocalSearchParams } from 'expo-router';
import { HabitDetail } from '@/screens/habit-detail';

export default function HabitRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <HabitDetail id={id} />;
}
