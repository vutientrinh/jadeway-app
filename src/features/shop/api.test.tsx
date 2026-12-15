import { act, renderHook } from '@testing-library/react-native';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { PropsWithChildren } from 'react';
import type { CheckoutRequest, CheckoutResult } from './types';
import { apiRequest } from '@/lib/api';
import { orderKeys } from '@/lib/query-keys';
import { shopKeys, useCancelPayment, useCheckout } from './api';

jest.mock('@/lib/api', () => ({
  apiRequest: jest.fn(),
  idempotencyHeaders: (headers: HeadersInit = {}) => new Headers(headers),
  jsonBody: (value: unknown) => JSON.stringify(value),
}));

const input: CheckoutRequest = {
  cartItemIds: ['cart-item-1'], addressId: 'address-1', shippingOptionIds: { seller: 'standard' }, paymentMethod: 'VIETQR',
};
const result: CheckoutResult = {
  parentOrderId: 'parent-1', orderNumber: 'ORD-1', sellerOrders: [],
  paymentIntent: { id: 'intent-1', parentOrderId: 'parent-1', orderNumber: 'ORD-1', method: 'VIETQR', status: 'CREATED', amount: '50000', expiresAt: '2027-01-01T00:00:00Z' },
};

describe('checkout request idempotency', () => {
  it('sends the same Idempotency-Key when the same checkout is retried', async () => {
    jest.mocked(apiRequest).mockResolvedValue(result as never);
    // `gcTime: Infinity` schedules no cache timer; the default 5-minute one kept Jest from exiting.
    const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false, gcTime: Infinity } } });
    const wrapper = ({ children }: PropsWithChildren) => <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>;
    const hook = await renderHook(() => useCheckout(), { wrapper });

    await act(async () => {
      await hook.result.current.mutateAsync({ input, idempotencyKey: 'checkout-key-stable' });
      await hook.result.current.mutateAsync({ input, idempotencyKey: 'checkout-key-stable' });
    });

    const calls = jest.mocked(apiRequest).mock.calls;
    expect(calls).toHaveLength(2);
    expect(calls.map(([, init]) => new Headers(init?.headers).get('Idempotency-Key'))).toEqual(['checkout-key-stable', 'checkout-key-stable']);
    expect(calls.every(([path]) => path === '/checkout')).toBe(true);
    queryClient.clear();
  });
});

describe('payment cancellation', () => {
  it('updates the payment and refreshes cached stock and orders only after success', async () => {
    const queryClient = new QueryClient({ defaultOptions: { mutations: { gcTime: Infinity } } });
    const wrapper = ({ children }: PropsWithChildren) => <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>;
    const intent = result.paymentIntent;
    const cancelled = { ...intent, status: 'CANCELLED' };
    const paymentKey = shopKeys.payment(intent.id);
    const affectedKeys = [shopKeys.cart, shopKeys.home, shopKeys.products({}), shopKeys.product('desk'), orderKeys.list(), orderKeys.detail('order-1')];
    affectedKeys.forEach((key) => queryClient.setQueryData(key, {}));
    queryClient.setQueryData(paymentKey, intent);
    const hook = await renderHook(useCancelPayment, { wrapper });

    jest.mocked(apiRequest).mockRejectedValueOnce(new Error('Cancel unavailable')).mockResolvedValueOnce(cancelled);
    await act(async () => {
      await expect(hook.result.current.mutateAsync(intent.id)).rejects.toThrow('Cancel unavailable');
    });
    expect(queryClient.getQueryData(paymentKey)).toEqual(intent);
    expect(affectedKeys.every((key) => !queryClient.getQueryState(key)?.isInvalidated)).toBe(true);

    await act(async () => { await hook.result.current.mutateAsync(intent.id); });
    expect(apiRequest).toHaveBeenLastCalledWith('/payment-intents/intent-1/cancel', { method: 'POST' });
    expect(queryClient.getQueryData(paymentKey)).toEqual(cancelled);
    expect(affectedKeys.every((key) => queryClient.getQueryState(key)?.isInvalidated)).toBe(true);
    queryClient.clear();
  });
});
