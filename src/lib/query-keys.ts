/** Query keys shared by more than one feature (returns invalidate orders). */
export const orderKeys = {
  all: ['commerce', 'orders'] as const,
  list: (tab?: string, size?: number) => ['commerce', 'orders', { tab, size }] as const,
  detail: (id: string) => ['commerce', 'order', id] as const,
};

export const ADDRESSES_KEY = ['me', 'addresses'] as const;
