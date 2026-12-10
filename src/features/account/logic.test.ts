import { lastActive, passwordErrors } from './logic';
import { defaultNotificationPreferences, parseNotificationPreferences } from '@/lib/preferences';

describe('passwordErrors', () => {
  it('accepts a valid change', () => expect(passwordErrors({ currentPassword: 'demo123', newPassword: 'longer-pass', confirm: 'longer-pass' })).toEqual({}));
  it('reports each field', () => {
    expect(passwordErrors({ currentPassword: '', newPassword: 'short', confirm: 'other' })).toEqual({ currentPassword: 'Enter your current password.', newPassword: 'Use at least 8 characters.', confirm: 'The two passwords do not match.' });
  });
  it('rejects reusing the current password', () => {
    expect(passwordErrors({ currentPassword: 'demo1234', newPassword: 'demo1234', confirm: 'demo1234' }).newPassword).toBe('Choose a password different from your current one.');
  });
});

describe('lastActive', () => {
  const now = Date.parse('2026-12-10T12:00:00Z');
  it('words recent and old activity', () => {
    expect(lastActive('2026-12-10T11:59:00Z', now)).toBe('Active now');
    expect(lastActive('2026-12-10T11:00:00Z', now)).toBe('Active 1 h ago');
    expect(lastActive('2026-12-10T11:30:00Z', now)).toBe('Active 30 min ago');
    expect(lastActive('2026-12-10T06:00:00Z', now)).toBe('Active 6 h ago');
    expect(lastActive('2026-12-09T06:00:00Z', now)).toBe('Active 1 day ago');
  });
});

describe('parseNotificationPreferences', () => {
  it('falls back to defaults for empty or broken data', () => {
    expect(parseNotificationPreferences(null)).toEqual(defaultNotificationPreferences);
    expect(parseNotificationPreferences('{nope')).toEqual(defaultNotificationPreferences);
  });
  it('keeps stored booleans and ignores other types', () => {
    expect(parseNotificationPreferences('{"orders":false,"wallet":"yes","promotions":true}')).toEqual({ orders: false, wallet: true, promotions: true });
  });
});
