import { router } from 'expo-router';
import { View } from 'react-native';
import { IconButton } from '@/components/button';
import { TabStack } from '@/components/tab-stack';

export default function TodayLayout() {
  return (
    <TabStack
      title="Today"
      right={() => (
        <View style={{ flexDirection: 'row' }}>
          <IconButton icon="add" label="Add a habit" onPress={() => router.push('/habit-form')} />
          <IconButton icon="settings" label="Settings" onPress={() => router.push('/settings')} />
        </View>
      )}
    />
  );
}
