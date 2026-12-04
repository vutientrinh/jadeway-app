import type { ShopperNotification } from '@web/features/commerce/types';
import { groupNotifications, notificationAge, notificationTarget } from './notifications';

const item = (id: string, createdAt: string): ShopperNotification => ({ id, kind: 'ORDER', title: id, body: '', href: '/', createdAt, readAt: null });

describe('notifications helpers', () => {
  it('maps web hrefs to app routes', () => {
    expect(notificationTarget('/me/orders/abc')).toBe('/orders/abc');
    expect(notificationTarget('/wallet/statement')).toBe('/wallet/statement');
    expect(notificationTarget('/unknown')).toBeNull();
    expect(notificationTarget('')).toBeNull();
  });
  it('formats age', () => {
    const now = Date.parse('2026-12-04T12:00:00Z');
    expect(notificationAge('2026-12-04T11:30:00Z', now)).toBe('30m');
    expect(notificationAge('2026-12-02T12:00:00Z', now)).toBe('2d');
  });
  it('groups by local day', () => {
    const now = new Date(2026, 11, 4, 12);
    const g = groupNotifications([item('a', new Date(2026, 11, 4, 9).toISOString()), item('b', new Date(2026, 11, 3, 9).toISOString())], now);
    expect(g.today.map((i) => i.id)).toEqual(['a']);
    expect(g.earlier.map((i) => i.id)).toEqual(['b']);
  });
});
