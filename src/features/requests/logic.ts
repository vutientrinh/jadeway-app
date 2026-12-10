import type { MoneyRequest } from './types';

/** Params for `/wallet/send` so accepting a request lands on the amount review with everything filled in. */
export function sendParamsForRequest(request: MoneyRequest): Record<string, string> {
  const params: Record<string, string> = { amount: request.amount };
  if (request.counterparty.phone) params.phone = request.counterparty.phone;
  if (request.note) params.note = request.note;
  return params;
}

export function requestAmountError(amount: string): string | undefined {
  if (!/^\d+$/.test(amount) || amount === '0') return 'Enter a positive whole VND amount.';
  if (amount.length > 12) return 'That amount is too large.';
  return undefined;
}
