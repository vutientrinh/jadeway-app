import { useMemo } from 'react';
import { OrdersScreen } from '@/features/orders/screens';
import { useMyReturns } from '@/features/returns/api';
import { returnsByOrder } from '@/features/returns/logic';

export default function Route() {
  const returns = useMyReturns();
  const returnByOrder = useMemo(() => returnsByOrder(returns.data?.content), [returns.data]);
  return <OrdersScreen returnByOrder={returnByOrder} />;
}
