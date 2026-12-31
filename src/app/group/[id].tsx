import { useLocalSearchParams } from 'expo-router';
import { Group } from '@/screens/league/group';

export default function GroupRoute() {
  const { id, name } = useLocalSearchParams<{ id: string; name?: string }>();
  return <Group id={id} name={name} />;
}
