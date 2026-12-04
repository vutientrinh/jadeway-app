import type { ReturnSummary } from '@web/features/commerce/types';
import { canSubmitReturn, isReturnOpen, photoName, refundTotal, returnHeadline, returnsByOrder, selectedItems } from './logic';

const lines = [
  { orderItemId: 'a', unitPrice: '150000', maxQuantity: 2 },
  { orderItemId: 'b', unitPrice: '99500', maxQuantity: 1 },
];

describe('return form logic', () => {
  it('sums the refund from unit price × quantity without floats and caps at maxQuantity', () => {
    expect(refundTotal(lines, { a: 2, b: 1 })).toBe('399500');
    expect(refundTotal(lines, { a: 5 })).toBe('300000');
    expect(refundTotal(lines, {})).toBe('0');
  });
  it('drops zero-quantity lines', () => {
    expect(selectedItems({ a: 1, b: 0 })).toEqual([{ orderItemId: 'a', quantity: 1 }]);
  });
  it('needs an item and a reason; "Something else" needs a comment; at most 5 photos', () => {
    const base = { items: [{}], reason: 'DAMAGED' as const, comment: '', photos: [] as string[] };
    expect(canSubmitReturn(base)).toBe(true);
    expect(canSubmitReturn({ ...base, items: [] })).toBe(false);
    expect(canSubmitReturn({ ...base, reason: undefined })).toBe(false);
    expect(canSubmitReturn({ ...base, reason: 'OTHER' })).toBe(false);
    expect(canSubmitReturn({ ...base, reason: 'OTHER', comment: ' why ' })).toBe(true);
    expect(canSubmitReturn({ ...base, photos: Array(6).fill('p.jpg') })).toBe(false);
  });
  it('keeps only the file name of a photo', () => {
    expect(photoName('file:///data/cache/Camera/IMG%201.jpg?x=1')).toBe('IMG 1.jpg');
  });
  it('knows which statuses are open and explains each', () => {
    expect(['REQUESTED', 'APPROVED', 'REJECTED', 'DISPUTED'].every((status) => isReturnOpen(status as never))).toBe(true);
    expect(['REFUNDED', 'CLOSED', 'CANCELLED'].some((status) => isReturnOpen(status as never))).toBe(false);
    expect(returnHeadline('REJECTED').hint).toMatch(/support/);
  });
  it('maps an order to its newest return', () => {
    const rows = [{ id: 'r2', orderId: 'o1' }, { id: 'r1', orderId: 'o1' }, { id: 'r3', orderId: 'o2' }] as ReturnSummary[];
    expect(returnsByOrder(rows).get('o1')?.id).toBe('r2');
    expect(returnsByOrder(undefined).size).toBe(0);
  });
});
