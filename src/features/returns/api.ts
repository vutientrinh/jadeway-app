import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiRequest, idempotencyHeaders, jsonBody } from '@/lib/api';
import type { Page } from '@/lib/api/types';
import { orderKeys } from '@/lib/query-keys';
import type { ShopperOrder } from '@/features/orders/types';
import type { ReturnCreate, ReturnDetail, ReturnSummary, Returnable } from './types';
import { isReturnOpen, returnPollInterval } from './logic';

export const returnKeys = {
  all: ['commerce', 'returns'] as const,
  returnable: (orderId: string) => ['commerce', 'returnable', orderId] as const,
  list: ['commerce', 'returns', 'list'] as const,
  detail: (id: string) => ['commerce', 'return', id] as const,
};

/** Delivered orders (the picker keeps those that still offer `RETURN`). */
export function useDeliveredOrders() {
  return useQuery({ queryKey: [...orderKeys.all, 'returnable-picker'], queryFn: () => apiRequest<Page<ShopperOrder>>('/me/orders?tab=DELIVERED&page=0&size=20') });
}

export function useReturnable(orderId: string) {
  return useQuery({
    queryKey: returnKeys.returnable(orderId),
    queryFn: () => apiRequest<Returnable>(`/me/orders/${encodeURIComponent(orderId)}/returnable`),
    enabled: Boolean(orderId),
  });
}

/** Every return of the shopper (newest first); small pages are enough for the order → return lookup. */
export function useMyReturns() {
  return useQuery({
    queryKey: returnKeys.list,
    queryFn: () => apiRequest<Page<ReturnSummary>>('/me/returns?page=0&size=50'),
    staleTime: 15_000,
  });
}

export function useReturn(id: string) {
  return useQuery({
    queryKey: returnKeys.detail(id),
    queryFn: () => apiRequest<ReturnDetail>(`/me/returns/${encodeURIComponent(id)}`),
    enabled: Boolean(id),
    refetchInterval: (query) => query.state.data && isReturnOpen(query.state.data.status) ? returnPollInterval : false,
  });
}

function useReturnMutation<TInput>(execute: (input: TInput) => Promise<ReturnDetail>) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: execute,
    onSuccess: (detail) => {
      client.setQueryData(returnKeys.detail(detail.id), detail);
      void client.invalidateQueries({ queryKey: returnKeys.all });
      void client.invalidateQueries({ queryKey: orderKeys.all });
      void client.invalidateQueries({ queryKey: orderKeys.detail(detail.orderId) });
    },
  });
}

export const useCreateReturn = () => useReturnMutation(({ idempotencyKey, ...input }: ReturnCreate & { idempotencyKey: string }) =>
  apiRequest<ReturnDetail>('/me/returns', { method: 'POST', headers: idempotencyHeaders({ 'Idempotency-Key': idempotencyKey }), body: jsonBody(input) }));

export const useCancelReturn = () => useReturnMutation((id: string) =>
  apiRequest<ReturnDetail>(`/me/returns/${encodeURIComponent(id)}/cancel`, { method: 'POST' }));

export const useReturnMessage = () => useReturnMutation(({ id, text }: { id: string; text: string }) =>
  apiRequest<ReturnDetail>(`/me/returns/${encodeURIComponent(id)}/messages`, { method: 'POST', body: jsonBody({ text }) }));

export const useEscalateReturn = () => useReturnMutation(({ id, note }: { id: string; note: string }) =>
  apiRequest<ReturnDetail>(`/me/returns/${encodeURIComponent(id)}/escalate`, { method: 'POST', body: jsonBody({ note }) }));
