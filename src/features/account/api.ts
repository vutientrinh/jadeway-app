import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiRequest, jsonBody } from '@/lib/api';

export interface DeviceSession { id: string; device: string; platform: string; location: string; lastActiveAt: string; current: boolean }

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
