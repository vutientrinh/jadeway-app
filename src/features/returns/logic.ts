import BigJs from 'big.js';
import type { ReturnReason, ReturnStatus, ReturnSummary } from '@web/features/commerce/types';

export const maxReturnPhotos = 5;
export const returnPollInterval = 8000;

export const reasonOptions: { value: ReturnReason; label: string }[] = [
  { value: 'DAMAGED', label: 'Arrived damaged' },
  { value: 'WRONG_ITEM', label: 'Wrong item' },
  { value: 'NOT_AS_DESCRIBED', label: 'Not as described' },
  { value: 'CHANGED_MIND', label: 'Changed my mind' },
  { value: 'OTHER', label: 'Something else' },
];
export const reasonLabel = (reason: ReturnReason) => reasonOptions.find((option) => option.value === reason)?.label ?? reason;

const openStatuses: ReturnStatus[] = ['REQUESTED', 'APPROVED', 'REJECTED', 'DISPUTED'];
export const isReturnOpen = (status: ReturnStatus) => openStatuses.includes(status);

/** What the shopper sees and what happens next, per status. */
export function returnHeadline(status: ReturnStatus): { title: string; hint: string } {
  switch (status) {
    case 'REQUESTED': return { title: 'Waiting for the seller', hint: 'The seller has 48 hours to answer. You can withdraw the request until then.' };
    case 'APPROVED': return { title: 'Send the goods back', hint: 'Your refund is paid as soon as the seller confirms receipt.' };
    case 'REJECTED': return { title: 'The seller declined', hint: 'You can ask Jadeway support to review the decision.' };
    case 'DISPUTED': return { title: 'With Jadeway support', hint: 'Support reviews both sides and decides: refund or release.' };
    case 'REFUNDED': return { title: 'Refunded', hint: 'The money is back in your wallet.' };
    case 'CLOSED': return { title: 'Closed without refund', hint: 'Support decided to release the payment to the seller.' };
    case 'CANCELLED': return { title: 'Request withdrawn', hint: 'You withdrew this return.' };
  }
}

const timelineLabels: Record<string, string> = {
  REQUESTED: 'Return requested', APPROVED: 'Approved by the seller', REJECTED: 'Declined by the seller', DISPUTED: 'Sent to Jadeway support',
  RECEIVED: 'Goods received by the seller', REFUNDED: 'Refund paid', CLOSED: 'Closed without refund', CANCELLED: 'Request withdrawn',
};
export const timelineLabel = (status: string) => timelineLabels[status] ?? status;

/** Quantities are capped to what is still returnable; lines at 0 are dropped. */
export function selectedItems(quantities: Record<string, number>) {
  return Object.entries(quantities).filter(([, quantity]) => quantity > 0).map(([orderItemId, quantity]) => ({ orderItemId, quantity }));
}

export function refundTotal(lines: { orderItemId: string; unitPrice: string; maxQuantity: number }[], quantities: Record<string, number>): string {
  return lines.reduce((sum, line) => sum.plus(new BigJs(line.unitPrice).times(Math.min(quantities[line.orderItemId] ?? 0, line.maxQuantity))), new BigJs(0)).toFixed(0);
}

export function canSubmitReturn(input: { items: unknown[]; reason?: ReturnReason; comment: string; photos: unknown[]; photosBusy?: boolean; photosFailed?: boolean }): boolean {
  return input.items.length > 0 && Boolean(input.reason) && (input.reason !== 'OTHER' || input.comment.trim().length > 0) && input.photos.length <= maxReturnPhotos && !input.photosBusy && !input.photosFailed;
}

/** File name (not the whole local path) goes to the API; the mock stores names. */
/** The address to show a read photo from: `url` of a private file, or the string older mocks return. */
export const photoUrl = (photo: { url: string } | string) => (typeof photo === 'string' ? photo : photo.url);

export const photoName = (uri: string) => decodeURIComponent(uri.split(/[\\/]/).pop()?.split('?')[0] || 'photo.jpg');

/** order id → its most recent return (the list is newest first). */
export function returnsByOrder(returns: ReturnSummary[] | undefined): Map<string, ReturnSummary> {
  const map = new Map<string, ReturnSummary>();
  for (const item of returns ?? []) if (!map.has(item.orderId)) map.set(item.orderId, item);
  return map;
}
