// Return API types. Source: jadeway-backend/docs/plan/api-contract.md and api-inventory.md (`/me/returns*`).
// Photos: reads give `PrivateFile` objects (short-lived `url`), writes send `{uploadId}` references (uploads contract §4).
import type { Id, IsoDateTime, Money } from '@/lib/api/types';
import type { PrivateFile, UploadRef } from '@/lib/uploads';
import type { SellerRef } from '@/features/shop/types';

export type ReturnReason = 'DAMAGED' | 'WRONG_ITEM' | 'NOT_AS_DESCRIBED' | 'CHANGED_MIND' | 'OTHER';
export type ReturnStatus = 'REQUESTED' | 'APPROVED' | 'REJECTED' | 'DISPUTED' | 'REFUNDED' | 'CLOSED' | 'CANCELLED';
export type ReturnAction = 'CANCEL' | 'ESCALATE' | 'MESSAGE';
export type ReturnActor = 'SHOPPER' | 'SELLER' | 'SUPPORT' | 'SYSTEM';
export type ReturnRefundTo = 'ORIGINAL' | 'WALLET';

export interface ReturnItem {
  orderItemId: Id;
  name: string;
  imageUrl: string;
  variantLabel: string;
  unitPrice: Money;
  quantity: number;
}

export interface ReturnSummary {
  id: Id;
  returnNumber: string;
  orderId: Id;
  orderNumber: string;
  seller: SellerRef;
  status: ReturnStatus;
  reason: ReturnReason;
  itemCount: number;
  refundAmount: Money;
  createdAt: IsoDateTime;
  sellerDeadline?: IsoDateTime;
}

export interface ReturnDetail extends ReturnSummary {
  items: ReturnItem[];
  comment?: string;
  photos: PrivateFile[];
  refundTo: ReturnRefundTo;
  rejectionReason?: string;
  timeline: { status: ReturnStatus | 'RECEIVED'; at: IsoDateTime; note?: string; actor: ReturnActor }[];
  messages: { id: Id; from: 'SHOPPER' | 'SELLER' | 'SUPPORT'; text: string; at: IsoDateTime }[];
  dispute?: {
    openedAt: IsoDateTime;
    note: string;
    outcome?: 'REFUND' | 'RELEASE';
    decidedAt?: IsoDateTime;
    decisionNote?: string;
  };
  refund?: { amount: Money; status: 'PENDING' | 'SUCCEEDED'; journalRef?: string };
  actions: ReturnAction[];
}

export interface ReturnableItem {
  orderItemId: Id;
  name: string;
  imageUrl: string;
  variantLabel: string;
  unitPrice: Money;
  maxQuantity: number;
}

export interface Returnable {
  eligible: boolean;
  reason?: string;
  windowEndsAt?: IsoDateTime;
  items: ReturnableItem[];
}

export interface ReturnCreate {
  orderId: Id;
  items: { orderItemId: Id; quantity: number }[];
  reason: ReturnReason;
  comment?: string;
  photos: UploadRef[];
  refundTo: ReturnRefundTo;
}
