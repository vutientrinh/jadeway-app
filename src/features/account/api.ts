import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiRequest, jsonBody } from '@/lib/api';
import type { Address, DeviceSession } from './types';


export const SESSIONS_KEY = ['me', 'sessions'] as const;

export const useSessions = () => useQuery({ queryKey: SESSIONS_KEY, queryFn: () => apiRequest<DeviceSession[]>('/me/sessions') });

export function useRevokeSession() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => apiRequest<void>(`/me/sessions/${encodeURIComponent(id)}`, { method: 'DELETE' }),
    onSettled: () => client.invalidateQueries({ queryKey: SESSIONS_KEY }),
  });
}

export function useSignOutOthers() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: () => apiRequest<void>('/me/sessions/sign-out-others', { method: 'POST' }),
    onSettled: () => client.invalidateQueries({ queryKey: SESSIONS_KEY }),
  });
}

/** Ends every session, this one included; the caller then discards its own tokens. */
export const signOutAllDevices = () => apiRequest<void>('/me/sessions/sign-out-all', { method: 'POST' });

export const useChangePassword = () => useMutation({
  mutationFn: (input: { currentPassword: string; newPassword: string }) => apiRequest<void>('/me/password', { method: 'PUT', body: jsonBody(input) }),
});

export const ADDRESSES_KEY = ['me', 'addresses'] as const;
/** Checkout reads the same list under `['addresses']`; keep both fresh after any change. */
function useRefreshAddresses() {
  const client = useQueryClient();
  return () => Promise.all([client.invalidateQueries({ queryKey: ADDRESSES_KEY }), client.invalidateQueries({ queryKey: ['addresses'] })]);
}

export type AddressInput = Pick<Address, 'recipient' | 'phone' | 'address' | 'isDefault'>;

export const useAddresses = () => useQuery({ queryKey: ADDRESSES_KEY, queryFn: () => apiRequest<Address[]>('/me/addresses'), staleTime: 30_000 });

export function useSaveAddress() {
  const refresh = useRefreshAddresses();
  return useMutation({
    mutationFn: ({ id, input }: { id?: string; input: Partial<AddressInput> }) => id
      ? apiRequest<Address>(`/me/addresses/${encodeURIComponent(id)}`, { method: 'PUT', body: jsonBody(input) })
      : apiRequest<Address>('/me/addresses', { method: 'POST', body: jsonBody(input) }),
    onSuccess: refresh,
  });
}

export function useDeleteAddress() {
  const refresh = useRefreshAddresses();
  return useMutation({ mutationFn: (id: string) => apiRequest<void>(`/me/addresses/${encodeURIComponent(id)}`, { method: 'DELETE' }), onSuccess: refresh });
}
