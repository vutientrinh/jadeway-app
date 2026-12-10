// Money-request API types. Source: local docs/product/api/wallet-requests.md (not yet in the backend contract).
import type { Id, IsoDateTime, Money } from '@/lib/api/types';
import type { Recipient } from '@/features/wallet/types';

export type MoneyRequestStatus = 'PENDING' | 'ACCEPTED' | 'DECLINED' | 'CANCELLED';
export type MoneyRequestDirection = 'INCOMING' | 'OUTGOING';

export interface MoneyRequest {
  id: Id;
  direction: MoneyRequestDirection;
  status: MoneyRequestStatus;
  amount: Money;
  note: string;
  /** The other person: who asked (incoming) or who was asked (outgoing). `phone` is the full number, used to prefill Send. */
  counterparty: Recipient & { phone?: string };
  createdAt: IsoDateTime;
}
