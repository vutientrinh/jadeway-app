import { useRouter } from 'expo-router';
import { View } from 'react-native';
import { AppHeader, AppText, Button, Card, IconTile, ListItem, Screen, type IconName } from '@/ui';

const helpTopics: { title: string; subtitle: string; icon: IconName; href?: '/orders' | '/wallet' }[] = [
  { title: 'Orders and delivery', subtitle: 'Track a parcel or ask for a return in My orders.', icon: 'Truck', href: '/orders' },
  { title: 'Payments and wallet', subtitle: 'Every top-up, payment and refund is listed in your wallet statement.', icon: 'Wallet', href: '/wallet' },
  { title: 'Account access', subtitle: 'New devices ask for a one-time code sent to your phone.', icon: 'ShieldCheck' },
];

export default function HelpScreen() {
  const router = useRouter();
  return <Screen>
    <AppHeader title="Help" onBack={() => router.back()} />
    <View style={{ paddingTop: 8 }}>{helpTopics.map((topic, index) => <ListItem key={topic.title} chevron={Boolean(topic.href)} divider={index < helpTopics.length - 1} onPress={topic.href ? () => router.push(topic.href!) : undefined} dividerInset={52} leading={<IconTile icon={topic.icon} />} title={topic.title} subtitle={topic.subtitle} />)}</View>
    <View style={{ paddingTop: 24 }}>
      <Card style={{ gap: 12 }}>
        <AppText variant="h3" accessibilityRole="header">Contact</AppText>
        <AppText variant="small" tone="muted">This is a demo. No real support desk is connected.</AppText>
        <Button title="Go to my orders" variant="secondary" onPress={() => router.push('/orders')} />
      </Card>
    </View>
  </Screen>;
}
