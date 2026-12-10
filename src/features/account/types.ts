// Account API types. Source: jadeway-backend/docs/plan/api-contract.md (auth, /me) and api-inventory.md.
// `/me/sessions` has no backend contract yet; DeviceSession mirrors what the app reads today.
import type { AuthTokens, Id, IsoDateTime } from '@/lib/api/types';

export type Role = 'SHOPPER' | 'SELLER_OWNER' | 'SELLER_STAFF' | 'ADMIN' | 'FINANCE' | 'SUPPORT';
export type KycTier = 0 | 1 | 2;

export interface User {
  id: Id;
  phone: string;
  email: string;
  fullName: string;
  roles: Role[];
  kycTier: KycTier;
  status: string;
}

/** Login / OTP-verify / refresh response: the token pair plus the signed-in user. */
export interface Tokens extends AuthTokens {
  user: User;
}

export interface Address {
  id: Id;
  recipient: string;
  phone: string;
  address: string;
  isDefault: boolean;
}

export interface DeviceSession {
  id: Id;
  device: string;
  platform: string;
  location: string;
  lastActiveAt: IsoDateTime;
  current: boolean;
}
