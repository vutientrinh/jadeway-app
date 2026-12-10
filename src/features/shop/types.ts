// Catalog, cart, checkout and payment-intent API types.
// Source: jadeway-backend/docs/plan/api-contract.md and api-inventory.md (catalog, cart, checkout, payment intents).
import type { Id, IsoDateTime, Money } from '@/lib/api/types';

export interface SellerRef {
  id: Id;
  slug: string;
  name: string;
  location: string;
  rating: string;
}

export interface SellerProfile extends SellerRef {
  description: string;
  logoUrl: string;
  bannerUrl: string;
  productCount: number;
  joinedAt: IsoDateTime;
  responseRate: string;
}

export interface Category {
  id: Id;
  slug: string;
  name: string;
  parentId: Id | null;
  iconName: string;
  attributes?: string[];
  productCount?: number;
}

export interface ProductSummary {
  id: Id;
  slug: string;
  name: string;
  imageUrl: string;
  price: Money;
  compareAtPrice?: Money;
  rating: string;
  ratingCount: number;
  soldCount: number;
  variantCount?: number;
  seller: SellerRef;
  inStock: boolean;
}

export interface Variant {
  id: Id;
  sku: string;
  options: Record<string, string>;
  price: Money;
  compareAtPrice?: Money;
  stock: number;
  weightGrams: number;
}

export interface ProductSpec {
  label: string;
  value: string;
}

export interface ProductReview {
  id: Id;
  displayName: string;
  rating: number;
  title: string;
  body: string;
  createdAt: IsoDateTime;
  verifiedPurchase: boolean;
}

export type RatingBreakdown = Record<1 | 2 | 3 | 4 | 5, number>;

export interface ProductShippingEstimate {
  destination: string;
  minDays: number;
  maxDays: number;
  fee: Money;
}

export type ProductStatus = 'DRAFT' | 'PENDING_REVIEW' | 'LIVE' | 'REJECTED' | 'HIDDEN';

/** Product video as read on the PDP (docs/product/api/uploads.md §5). */
export interface ProductVideo {
  url: string;
  posterUrl: string;
  durationSeconds: number;
}

export interface ProductDetail extends ProductSummary {
  description: string;
  images: string[];
  /** First gallery item on the PDP when present. */
  video?: ProductVideo;
  attributes: { name: string; value: string }[];
  options: { name: string; values: string[] }[];
  variants: Variant[];
  category: { slug: string; name: string };
  status: ProductStatus;
  specs?: ProductSpec[];
  reviews?: ProductReview[];
  ratingBreakdown?: RatingBreakdown;
  shippingEstimate?: ProductShippingEstimate;
  shippingDimensions?: { lengthCm: number; widthCm: number; heightCm: number };
}

export interface HomeBanner {
  id: Id;
  title: string;
  subtitle: string;
  href: string;
  imageUrl: string;
}

export interface CatalogHome {
  banners: HomeBanner[];
  deals: ProductSummary[];
  recommended: ProductSummary[];
  categories: Category[];
}

export interface CartItem {
  id: Id;
  variantId: Id;
  productSlug: string;
  name: string;
  variantLabel: string;
  imageUrl: string;
  unitPrice: Money;
  quantity: number;
  stock: number;
  maxQuantity: number;
  selected: boolean;
  available: boolean;
  priceChangedFrom?: Money;
}

export interface CartGroup {
  seller: SellerRef;
  items: CartItem[];
}

export interface Cart {
  groups: CartGroup[];
  selectedCount: number;
  selectedSubtotal: Money;
}

export interface ShippingOption {
  id: Id;
  name: string;
  fee: Money;
  etaDays: number;
}

export interface CheckoutQuoteGroup extends CartGroup {
  subtotal: Money;
  shippingOptions: ShippingOption[];
  selectedShippingOptionId: Id;
  shippingFee: Money;
}

export interface CheckoutQuote {
  groups: CheckoutQuoteGroup[];
  itemsTotal: Money;
  shippingTotal: Money;
  discount: Money;
  total: Money;
  walletAvailable: Money;
  warnings: string[];
}

export type PaymentMethod = 'WALLET' | 'VIETQR';

export interface CheckoutRequest {
  cartItemIds: Id[];
  addressId: Id;
  shippingOptionIds: Record<string, Id>;
  paymentMethod: PaymentMethod;
  notes?: Record<string, string>;
}

export type PaymentIntentStatus =
  | 'CREATED' | 'PROCESSING' | 'REQUIRES_ACTION' | 'SUCCEEDED' | 'FAILED' | 'EXPIRED' | 'CANCELLED';

export interface PaymentIntent {
  id: Id;
  parentOrderId: Id;
  orderNumber: string;
  method: PaymentMethod;
  status: PaymentIntentStatus;
  amount: Money;
  expiresAt: IsoDateTime;
  reference?: string;
  qrPayload?: string;
  otpRequired?: boolean;
  otpId?: string;
  failureReason?: string;
}

export interface CheckoutSellerOrder {
  id: Id;
  orderNumber: string;
  seller: SellerRef;
  total: Money;
}

export interface CheckoutResult {
  parentOrderId: Id;
  orderNumber: string;
  sellerOrders: CheckoutSellerOrder[];
  paymentIntent: PaymentIntent;
}

/** One seller order as listed for the order-success page (`GET /me/orders?tab=TO_SHIP`): the fields that screen reads. */
export interface ParentOrderSellerOrder {
  id: Id;
  orderNumber: string;
  parentOrderId: Id;
  total: Money;
  status: string;
  seller: { name: string };
  itemsPreview: { name: string; imageUrl: string; quantity: number; variantLabel: string }[];
}
