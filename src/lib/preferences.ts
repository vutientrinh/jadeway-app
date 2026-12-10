import { useCallback, useEffect, useState } from 'react';
import { getItemAsync, setItemAsync } from './secure-storage';

/** What the shopper wants to hear about. Kept on this device until the API has a settings endpoint. */
export interface NotificationPreferences { orders: boolean; wallet: boolean; promotions: boolean }

export const defaultNotificationPreferences: NotificationPreferences = { orders: true, wallet: true, promotions: false };
const KEY = 'notification-preferences';

export function parseNotificationPreferences(raw: string | null): NotificationPreferences {
  if (!raw) return defaultNotificationPreferences;
  try {
    const value = JSON.parse(raw) as Partial<Record<keyof NotificationPreferences, unknown>>;
    return {
      orders: typeof value.orders === 'boolean' ? value.orders : defaultNotificationPreferences.orders,
      wallet: typeof value.wallet === 'boolean' ? value.wallet : defaultNotificationPreferences.wallet,
      promotions: typeof value.promotions === 'boolean' ? value.promotions : defaultNotificationPreferences.promotions,
    };
  } catch {
    return defaultNotificationPreferences;
  }
}

export function useNotificationPreferences() {
  const [preferences, setPreferences] = useState(defaultNotificationPreferences);
  const [loaded, setLoaded] = useState(false);
  useEffect(() => {
    let active = true;
    getItemAsync(KEY).then((raw) => { if (active) setPreferences(parseNotificationPreferences(raw)); }).catch(() => undefined).finally(() => { if (active) setLoaded(true); });
    return () => { active = false; };
  }, []);
  const update = useCallback((key: keyof NotificationPreferences, value: boolean) => {
    setPreferences((current) => {
      const next = { ...current, [key]: value };
      void setItemAsync(KEY, JSON.stringify(next)).catch(() => undefined);
      return next;
    });
  }, []);
  return { preferences, loaded, update };
}
