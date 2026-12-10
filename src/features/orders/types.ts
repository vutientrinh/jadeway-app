// Shopper order API types. Source: jadeway-backend/docs/plan/api-contract.md and api-inventory.md (`/me/orders*`).
import type { Id, IsoDateTime, Money } from '@/lib/api/types';
import type { PaymentIntentStatus, PaymentMethod, SellerRef } from '@/features/shop/types';

/** Order lifecycle (backend `SellerOrderStatus`); a shopper order carries the status of its seller order. */
export type OrderStatus =
  | 'PENDING_PAYMENT' | 'PAID' | 'CONFIRMED' | 'PACKED' | 'SHIPPED' | 'DELIVERED' | 'COMPLETED'
  | 'CANCELLED' | 'RETURN_REQUESTED' | 'RETURNED' | 'REFUNDED' | 'DELIVERY_FAILED';

export type ShopperOrderTab =
  | 'TO_PAY' | 'TO_SHIP' | 'SHIPPING' | 'TO_RECEIVE' | 'DELIVERED' | 'TO_CONFIRM' | 'RETURNS' | 'CANCELLED';

export type OrderAction = 'PAY' | 'CANCEL' | 'CONFIRM_RECEIVED' | 'RETURN' | 'TRACK';

export interface OrderItemPreview {
  name: string;
  imageUrl: string;
  variantLabel: string;
  quantity: number;
}

export interface ShopperOrder {
  id: Id;
  orderNumber: string;
  parentOrderId: Id;
  paymentIntentId: Id;
  seller: SellerRef;
  status: OrderStatus;
  itemsPreview: OrderItemPreview[];
  itemCount: number;
  total: Money;
  createdAt: IsoDateTime;
  actions: OrderAction[];
  /** Latest return on this order, when one exists (links to /me/returns/:id). */
  returnId?: Id;
}

export interface OrderLine extends OrderItemPreview {
  /** The `orderItemId` used by returns. */
  id: Id;
  variantId?: Id;
  unitPrice: Money;
  lineTotal: Money;
}

export interface OrderDetail extends ShopperOrder {
  items: OrderLine[];
  shippingAddress: { recipient: string; phone: string; address: string };
  shippingFee: Money;
  discount: Money;
  /** The shopper pressed "Confirm received". The order stays DELIVERED until `completesAt`. */
  receivedConfirmedAt?: IsoDateTime;
  /** When the daily job completes a DELIVERED order (end of the return window). */
  completesAt?: IsoDateTime;
  payment: {
    intentId: Id;
    method: PaymentMethod;
    status: PaymentIntentStatus;
    paidAt?: IsoDateTime;
  };
  timeline: { status: OrderStatus; at: IsoDateTime; note?: string }[];
  shipment?: {
    carrier: string;
    trackingNo: string;
    events: { status: string; at: IsoDateTime; location: string }[];
  };
}
