import { act, renderHook } from '@testing-library/react-native';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { PropsWithChildren } from 'react';
import { apiRequest } from '@/lib/api';
import { orderKeys } from '@/lib/query-keys';
import { useOrderAction } from './api';

jest.mock('@/lib/api', () => ({
  apiRequest: jest.fn(),
  jsonBody: (value: unknown) => JSON.stringify(value),
}));

it('refreshes wallet balance, activity and orders after cancellation succeeds', async () => {
  const client = new QueryClient({ defaultOptions: { mutations: { gcTime: Infinity } } });
  const wrapper = ({ children }: PropsWithChildren) => <QueryClientProvider client={client}>{children}</QueryClientProvider>;
  const detail = orderKeys.detail('order-1');
  const affected = [['wallet'], ['wallet', 'me'], ['wallet', 'transactions', { page: 0, size: 5 }], orderKeys.list('TO_SHIP', 10)];
  const paidOrder = { id: 'order-1', status: 'PAID' };
  const cancelledOrder = { ...paidOrder, status: 'CANCELLED' };
  affected.forEach((key) => client.setQueryData(key, {}));
  client.setQueryData(detail, paidOrder);
  jest.mocked(apiRequest).mockRejectedValueOnce(new Error('Refund unavailable')).mockResolvedValueOnce(cancelledOrder);

  const hook = await renderHook(useOrderAction, { wrapper });
  const input = { id: paidOrder.id, action: 'cancel', reason: 'Changed my mind' } as const;
  await act(async () => {
    await expect(hook.result.current.mutateAsync(input)).rejects.toThrow('Refund unavailable');
  });
  expect(client.getQueryData(detail)).toEqual(paidOrder);
  expect(affected.every((key) => !client.getQueryState(key)?.isInvalidated)).toBe(true);

  await act(async () => { await hook.result.current.mutateAsync(input); });
  expect(apiRequest).toHaveBeenLastCalledWith('/me/orders/order-1/cancel', { method: 'POST', body: JSON.stringify({ reason: input.reason }) });
  expect(client.getQueryData(detail)).toEqual(cancelledOrder);
  expect(affected.every((key) => client.getQueryState(key)?.isInvalidated)).toBe(true);
  client.clear();
});
