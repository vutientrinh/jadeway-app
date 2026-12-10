import { useRouter, type Href } from 'expo-router';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { View } from 'react-native';
import type { ShopperNotification } from '@/lib/notifications';
import { apiRequest, jsonBody } from '@/lib/api';
import { fetchNotifications, groupNotificationsByDay, NOTIFICATIONS_KEY, notificationAge, notificationIcons, notificationTarget } from '@/lib/notifications';
import { useTokens } from '@/theme/theme';
import { AppHeader, AppText, Button, EmptyState, ErrorState, Icon, ListGroup, ListItem, Screen, Skeleton } from '@/ui';

const KEY = NOTIFICATIONS_KEY;

export default function NotificationsScreen() {
  const router = useRouter();
  const tokens = useTokens();
  const client = useQueryClient();
  const back = () => (router.canGoBack() ? router.back() : router.replace('/me'));
  const query = useQuery({ queryKey: KEY, queryFn: fetchNotifications });
  const markRead = useMutation({
    mutationFn: (input: { ids: string[] } | { all: true }) => apiRequest<void>('/me/notifications/read', { method: 'POST', body: jsonBody(input) }),
    onSuccess: () => client.invalidateQueries({ queryKey: KEY }),
  });
  const items = query.data?.content ?? [];
  const unread = items.filter((item) => !item.readAt).length;
  const sections = groupNotificationsByDay(items);

  const open = (item: ShopperNotification) => {
    if (!item.readAt) markRead.mutate({ ids: [item.id] });
    const target = notificationTarget(item.href);
    if (target) router.push(target as Href);
  };
  const row = (item: ShopperNotification, index: number, list: ShopperNotification[]) => {
    const isUnread = !item.readAt;
    return <ListItem key={item.id} inset dividerInset={48} divider={index < list.length - 1} onPress={() => open(item)}
      accessibilityLabel={`${isUnread ? 'Unread. ' : ''}${item.title}. ${item.body}`}
      leading={<Icon name={notificationIcons[item.kind]} size={20} color={tokens.mutedForeground} />}
      title={item.title} subtitle={item.body}
      trailing={<View style={{ alignItems: 'flex-end', gap: 6 }}>
        <AppText variant="caption" tone="muted" numberOfLines={1}>{notificationAge(item.createdAt)}</AppText>
        {isUnread ? <View accessibilityLabel="Unread" style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: tokens.primary }} /> : null}
      </View>} />;
  };

  return <Screen refreshing={query.isRefetching} onRefresh={() => { void query.refetch(); }}>
    <AppHeader title="Notifications" onBack={back} right={unread > 0 ? <Button title="Mark all read" variant="secondary" size="sm" loading={markRead.isPending} onPress={() => markRead.mutate({ all: true })} /> : undefined} />
    {query.isPending ? <View style={{ gap: 20, paddingTop: 16 }}>{[0, 1, 2, 3].map((key) => <View key={key} style={{ gap: 8 }}><Skeleton width="50%" height={18} /><Skeleton width="85%" height={14} /></View>)}</View> : null}
    {query.isError ? <ErrorState message="Notifications could not be loaded." retry={() => { void query.refetch(); }} /> : null}
    {query.data && items.length === 0 ? <EmptyState illustration="empty-notifications" title="You're all caught up" description="Order updates and account alerts will appear here." action={<Button title="View my orders" variant="secondary" onPress={() => router.push('/orders')} />} /> : null}
    <View style={{ gap: 20, paddingTop: 8 }}>
      {sections.map((section) => <ListGroup key={section.key} label={section.label}>{section.items.map(row)}</ListGroup>)}
    </View>
  </Screen>;
}
