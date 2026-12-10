import { useQuery } from '@tanstack/react-query';
import { apiRequest } from './api';
import type { Recipient } from '@/features/wallet/types';

export const contactsKey = ['wallet', 'contacts'] as const;

/** Recent transfer counterparties (`GET /wallets/me/contacts`); used by Send and by money requests. */
export function useContacts() {
  return useQuery({ queryKey: contactsKey, queryFn: () => apiRequest<Recipient[]>('/wallets/me/contacts') });
}
