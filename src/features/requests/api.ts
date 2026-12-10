import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiRequest, jsonBody } from '@/lib/api';
import type { MoneyRequest, MoneyRequestDirection } from './types';

export const requestKeys = { all: ['wallet', 'requests'] as const, list: (direction: MoneyRequestDirection) => ['wallet', 'requests', direction] as const };

export function useMoneyRequests(direction: MoneyRequestDirection) {
  return useQuery({ queryKey: requestKeys.list(direction), queryFn: () => apiRequest<MoneyRequest[]>(`/wallets/me/requests?direction=${direction}`) });
}

export function useCreateRequest() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: ({ fromUserId, amount, note, key }: { fromUserId: string; amount: string; note: string; key: string }) =>
      apiRequest<MoneyRequest>('/wallets/me/requests', { method: 'POST', headers: { 'Idempotency-Key': key }, body: jsonBody({ fromUserId, amount, note }) }),
    onSuccess: () => client.invalidateQueries({ queryKey: requestKeys.all }),
  });
}

/** `accept` only records the decision; the money moves through the normal Send flow. */
export function useRequestAction(action: 'accept' | 'decline' | 'cancel') {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => apiRequest<MoneyRequest>(`/wallets/me/requests/${encodeURIComponent(id)}/${action}`, { method: 'POST' }),
    onSuccess: () => client.invalidateQueries({ queryKey: requestKeys.all }),
  });
}
