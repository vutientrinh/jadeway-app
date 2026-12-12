// Wallet API types. Source: jadeway-backend/docs/plan/api-contract.md (wallet, top-ups, transfers) and api-inventory.md.
import type { Id, IsoDateTime, Money } from '@/lib/api/types';
import type { KycTier } from '@/features/account/types';

export type WalletLimits = {
  maxBalance: Money;
  perTransaction: Money;
  monthlyOutflow: Money;
  monthlyOutflowUsed: Money;
};

export interface Wallet {
  id: Id;
  status: string;
  currency: 'VND';
  ledgerBalance: Money;
  heldAmount: Money;
  availableBalance: Money;
  kycTier: KycTier;
  limits: WalletLimits;
  otpThreshold?: Money;
}

export interface Recipient {
  userId: Id;
  maskedName: string;
  maskedPhone: string;
  fullName?: string;
}

export type TransactionType = 'TOP_UP' | 'TRANSFER_IN' | 'TRANSFER_OUT' | 'PAYMENT' | 'REFUND' | 'WITHDRAWAL';
export type TransactionStatus = 'PENDING' | 'COMPLETED' | 'FAILED' | 'EXPIRED';

export interface Transaction {
  id: Id;
  type: TransactionType;
  direction: 'IN' | 'OUT';
  status: TransactionStatus;
  amount: Money;
  balanceAfter: Money;
  counterparty?: Recipient;
  reference: string;
  note: string;
  createdAt: IsoDateTime;
  journalId: Id;
  timeline: { status: string; createdAt: IsoDateTime }[];
}

export interface TopUp {
  id: Id;
  reference: string;
  amount: Money;
  status: TransactionStatus;
  qrPayload: string;
  expiresAt: IsoDateTime;
  createdAt?: IsoDateTime;
  balanceAfter?: Money;
}

export interface Transfer {
  id: Id;
  status: 'COMPLETED' | 'OTP_REQUIRED';
  otpId?: string;
  resendAvailableAt?: IsoDateTime;
  expiresAt?: IsoDateTime;
}

/** `GET /wallets/me/qr`: the shopper's receive-money QR. */
export interface WalletQr {
  payload: string;
  userId: Id;
  maskedName: string;
}

// Bank simulator (dev/demo only, never a product flow): `/bank-sim/*` on the mock or the backend simulator.
export interface BankSimAccount {
  id: Id;
  accountNo: string;
  balance: Money;
}
export interface BankSimTransfer {
  id: Id;
  status: string;
  reference: string;
}
