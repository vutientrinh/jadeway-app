import { ScrollView, Text, View } from 'react-native';
import { useTokens } from '@/theme/theme';
import { radius, type, withAlpha } from '@/theme/tokens';
import { Icon, type IconName } from './icon';
import { PressableScale } from './controls';
import { InitialsAvatar } from './auth';

export interface InfoItem { icon: IconName; title?: string; text: string }

/**
 * Quiet icon-led card for "what happens next" / limits / tips (TASK-074). No illustration: it sits next to forms and lists.
 * Numbers in `text` must come from data, never typed.
 */
export function InfoCard({ title, items, numbered = false }: { title?: string; items: InfoItem[]; numbered?: boolean }) {
  const tokens = useTokens();
  return <View style={{ gap: 12, padding: 16, borderRadius: radius.lg, backgroundColor: tokens.card, borderWidth: 1, borderColor: tokens.border }}>
    {title ? <Text accessibilityRole="header" style={[type.h3, { color: tokens.foreground }]}>{title}</Text> : null}
    {items.map((item, index) => <View key={item.text} style={{ flexDirection: 'row', gap: 12, alignItems: 'flex-start' }}>
      <View style={{ width: 32, height: 32, borderRadius: radius.full, backgroundColor: withAlpha(tokens.primary, 0.1), alignItems: 'center', justifyContent: 'center' }}>
        {numbered ? <Text style={[type.small, { color: tokens.primary, fontWeight: '600' }]}>{index + 1}</Text> : <Icon name={item.icon} size={18} color={tokens.primary} />}
      </View>
      <View style={{ flex: 1, minWidth: 0, gap: 2, paddingTop: 5 }}>
        {item.title ? <Text style={[type.body, { color: tokens.foreground, fontWeight: '600' }]}>{item.title}</Text> : null}
        <Text style={[type.small, { color: tokens.mutedForeground }]}>{item.text}</Text>
      </View>
    </View>)}
  </View>;
}

/** Horizontal avatar chips for recent contacts. */
export function ContactChips({ contacts, onPress }: { contacts: { userId: string; maskedName: string; maskedPhone: string }[]; onPress: (userId: string) => void }) {
  const tokens = useTokens();
  return <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginHorizontal: -16 }} contentContainerStyle={{ gap: 12, paddingHorizontal: 16 }}>
    {contacts.map((contact) => <PressableScale key={contact.userId} accessibilityRole="button" accessibilityLabel={`${contact.maskedName}, ${contact.maskedPhone}`} onPress={() => onPress(contact.userId)} style={{ width: 80, alignItems: 'center', gap: 6 }}>
      <InitialsAvatar name={contact.maskedName} size={48} />
      <Text numberOfLines={1} style={[type.caption, { color: tokens.foreground, maxWidth: 80 }]}>{contact.maskedName}</Text>
    </PressableScale>)}
  </ScrollView>;
}
