import { useQuery } from '@tanstack/react-query';
import { apiRequest } from './api';
import type { Id, IsoDateTime, Page } from './api/types';
import { useAuth } from './session';
import type { IconName } from '@/ui/icon';

export type NotificationKind = 'ORDER' | 'PAYMENT' | 'WALLET' | 'ACCOUNT';

/** `GET /me/notifications` item. */
export interface ShopperNotification {
  id: Id;
  kind: NotificationKind;
  title: string;
  body: string;
  href: string;
  createdAt: IsoDateTime;
  readAt: IsoDateTime | null;
}

export function notificationTarget(href: string | null | undefined): string | null {
  if (!href) return null;
  const order = /^\/(?:me\/)?orders\/([^/?#]+)/.exec(href);
  if (order) return `/orders/${order[1]}`;
  const ret = /^\/(?:me\/)?returns\/([^/?#]+)/.exec(href);
  if (ret) return `/returns/${ret[1]}`;
  const tx = /^\/wallet\/transactions?\/([^/?#]+)/.exec(href);
  if (tx) return `/wallet/transaction/${tx[1]}`;
  if (href.startsWith('/wallet/request')) return '/wallet/request';
  if (href.startsWith('/wallet/statement')) return '/wallet/statement';
  if (href.startsWith('/wallet/top-up')) return '/wallet/top-up';
  if (href === '/orders' || href === '/me/orders') return '/orders';
  return null;
}

export function notificationAge(iso: string, now = Date.now()): string {
  const minutes = Math.max(0, Math.round((now - Date.parse(iso)) / 60000));
  if (Number.isNaN(minutes) || minutes < 1) return 'now';
  if (minutes < 60) return `${minutes}m`;
  const hours = Math.round(minutes / 60);
  return hours < 24 ? `${hours}h` : `${Math.round(hours / 24)}d`;
}

export function groupNotifications(items: ShopperNotification[], now = new Date()) {
  const start = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const today = items.filter((item) => Date.parse(item.createdAt) >= start);
  return { today, earlier: items.filter((item) => !today.includes(item)) };
}

export type NotificationSection = { key: string; label: string; items: ShopperNotification[] };

/** Day sections, newest first: Today, Yesterday, then one section per older calendar day. */
export function groupNotificationsByDay(items: ShopperNotification[], now = new Date(), locale = 'en-US'): NotificationSection[] {
  const day = (time: number) => { const d = new Date(time); return new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime(); };
  const today = day(now.getTime());
  const yesterday = day(today - 12 * 3600_000);
  const sections: NotificationSection[] = [];
  for (const item of items) {
    const start = day(Date.parse(item.createdAt));
    if (Number.isNaN(start)) continue;
    const label = start >= today ? 'Today' : start === yesterday ? 'Yesterday' : new Intl.DateTimeFormat(locale, { dateStyle: 'medium' }).format(start);
    const last = sections[sections.length - 1];
    if (last && last.key === String(start >= today ? today : start)) last.items.push(item);
    else sections.push({ key: String(start >= today ? today : start), label, items: [item] });
  }
  return sections;
}

export const notificationIcons: Record<NotificationKind, IconName> = {
  ORDER: 'Package',
  PAYMENT: 'CreditCard',
  WALLET: 'Wallet',
  ACCOUNT: 'User',
};

/** Shared by the Notifications screen and the BrandBar bell, so both read one cache entry. */
export const NOTIFICATIONS_KEY = ['me', 'notifications'] as const;
export const fetchNotifications = () => apiRequest<Page<ShopperNotification>>('/me/notifications?size=50');

/** Unread notifications for the bell badge; 0 for guests and until loaded. */
export function useUnreadNotificationCount(): number {
  const auth = useAuth();
  const query = useQuery({ queryKey: NOTIFICATIONS_KEY, queryFn: fetchNotifications, enabled: auth.authenticated, staleTime: 30_000 });
  return (query.data?.content ?? []).filter((item) => !item.readAt).length;
}
