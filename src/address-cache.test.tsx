import { act, renderHook, waitFor } from '@testing-library/react-native';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { PropsWithChildren } from 'react';
import { useAddresses as useAccountAddresses } from '@/features/account/api';
import type { Address } from '@/features/account/types';
import { useAddresses as useCheckoutAddresses, useCreateAddress } from '@/features/shop/api';
import { apiRequest } from '@/lib/api';

jest.mock('@/lib/api', () => ({ apiRequest: jest.fn(), jsonBody: JSON.stringify }));

it('refreshes the previously loaded account addresses when checkout creates an address', async () => {
  const address: Address = { id: 'new', recipient: 'Demo Shopper', phone: '0900000001', address: '1 Demo Street', isDefault: false };
  const request = jest.mocked(apiRequest);
  request.mockResolvedValueOnce([]).mockResolvedValueOnce(address).mockResolvedValueOnce([address]);
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: Infinity, staleTime: 30_000 }, mutations: { gcTime: Infinity } } });
  const wrapper = ({ children }: PropsWithChildren) => <QueryClientProvider client={client}>{children}</QueryClientProvider>;
  const account = await renderHook(useAccountAddresses, { wrapper });
  await waitFor(() => expect(account.result.current.data).toEqual([]));
  await account.unmount();
  const checkout = await renderHook(() => ({ addresses: useCheckoutAddresses(true), create: useCreateAddress() }), { wrapper });
  expect(checkout.result.current.addresses.data).toEqual([]);

  await act(async () => { await checkout.result.current.create.mutateAsync({ recipient: address.recipient, phone: address.phone, address: address.address }); });

  const revisited = await renderHook(useAccountAddresses, { wrapper });
  await waitFor(() => expect(revisited.result.current.data).toEqual([address]));
  expect(request.mock.calls.map(([path, options]) => [path, options?.method ?? 'GET'])).toEqual([
    ['/me/addresses', 'GET'], ['/me/addresses', 'POST'], ['/me/addresses', 'GET'],
  ]);
  await revisited.unmount();
  await checkout.unmount();
  client.clear();
});
