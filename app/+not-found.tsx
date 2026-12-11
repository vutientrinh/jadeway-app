import { useRouter } from 'expo-router';
import { View } from 'react-native';
import { Button, EmptyState, Screen } from '@/ui';

export default function NotFoundScreen() {
  const router = useRouter();
  return <Screen>
    <EmptyState illustration="error-not-found" title="This page doesn't exist" description="The link may be old or mistyped." action={<View style={{ gap: 12 }}><Button title="Back to home" icon="House" onPress={() => router.replace('/')} /><Button title="Search the shop" icon="Search" variant="secondary" onPress={() => router.replace('/search')} /></View>} />
  </Screen>;
}
