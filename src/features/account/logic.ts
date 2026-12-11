import { z } from 'zod';

export const changePasswordSchema = z.object({
  currentPassword: z.string().min(1, 'Enter your current password.'),
  newPassword: z.string().min(8, 'Use at least 8 characters.'),
  confirm: z.string(),
}).superRefine((value, context) => {
  if (value.newPassword && value.newPassword === value.currentPassword) context.addIssue({ code: 'custom', path: ['newPassword'], message: 'Choose a password different from your current one.' });
  if (value.confirm !== value.newPassword) context.addIssue({ code: 'custom', path: ['confirm'], message: 'The two passwords do not match.' });
});

/** First error per field, for inline messages. */
export function passwordErrors(input: { currentPassword: string; newPassword: string; confirm: string }): Partial<Record<'currentPassword' | 'newPassword' | 'confirm', string>> {
  const result = changePasswordSchema.safeParse(input);
  if (result.success) return {};
  const errors: Partial<Record<'currentPassword' | 'newPassword' | 'confirm', string>> = {};
  for (const issue of result.error.issues) {
    const key = issue.path[0] as 'currentPassword' | 'newPassword' | 'confirm';
    errors[key] ??= issue.message;
  }
  return errors;
}

export function lastActive(iso: string, now = Date.now()): string {
  const minutes = Math.max(0, Math.round((now - Date.parse(iso)) / 60000));
  if (Number.isNaN(minutes) || minutes < 2) return 'Active now';
  if (minutes < 60) return `Active ${minutes} min ago`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `Active ${hours} h ago`;
  const days = Math.round(hours / 24);
  return `Active ${days} ${days === 1 ? 'day' : 'days'} ago`;
}

export interface AddressDraft { recipient: string; phone: string; address: string; isDefault: boolean }
export const emptyAddressDraft: AddressDraft = { recipient: '', phone: '', address: '', isDefault: false };

/** Field errors for the address form; an empty object means valid. */
export function addressErrors(draft: AddressDraft): Partial<Record<'recipient' | 'phone' | 'address', string>> {
  const errors: Partial<Record<'recipient' | 'phone' | 'address', string>> = {};
  if (draft.recipient.trim().length < 2) errors.recipient = 'Enter the recipient’s full name.';
  if (!/^(\+?84|0)\d{9}$/.test(draft.phone.replace(/[\s.-]/g, ''))) errors.phone = 'Enter a valid phone number, e.g. 0901234567.';
  if (draft.address.trim().length < 8) errors.address = 'Enter the street, ward, district and city.';
  return errors;
}

export type DeviceKind = 'phone' | 'tablet' | 'desktop' | 'browser';
/** The API gives free-text `device` + `platform`; map them to an icon kind. */
export function deviceKind(session: Pick<import('./types').DeviceSession, 'device' | 'platform'>): DeviceKind {
  const text = `${session.device} ${session.platform}`.toLowerCase();
  if (/ipad|tablet|\btab\b|galaxy tab/.test(text)) return 'tablet';
  if (/chrome|safari|firefox|edge|browser|\bweb\b/.test(text)) return 'browser';
  if (/windows|macos|mac os|macbook|imac|linux|desktop|laptop|\bpc\b/.test(text)) return 'desktop';
  return 'phone';
}
