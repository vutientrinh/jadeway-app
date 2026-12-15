/** Query keys shared by more than one feature. */
const orderDetailPrefix = ['commerce', 'order'] as const;
export const orderKeys = {
  all: ['commerce', 'orders'] as const,
  list: (tab?: string, size?: number) => ['commerce', 'orders', { tab, size }] as const,
  details: orderDetailPrefix,
  detail: (id: string) => [...orderDetailPrefix, id] as const,
};

export const ADDRESSES_KEY = ['me', 'addresses'] as const;
