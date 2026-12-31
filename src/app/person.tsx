import { useLocalSearchParams } from 'expo-router';
import { PersonSheet } from '@/screens/league/person';

export default function PersonRoute() {
  const { id, name, color, group } = useLocalSearchParams<{ id: string; name: string; color: string; group?: string }>();
  return <PersonSheet id={id} name={name} color={Number(color)} group={group} />;
}
