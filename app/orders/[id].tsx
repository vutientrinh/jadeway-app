import { useLocalSearchParams } from 'expo-router';
import { OrderDetailScreen } from '@/features/orders/screens';
import { useMyReturns } from '@/features/returns/api';
import { returnsByOrder } from '@/features/returns/logic';

export default function Route() {
  const { id = '' } = useLocalSearchParams<{ id: string }>();
  const orderReturn = returnsByOrder(useMyReturns().data?.content).get(id);
  return <OrderDetailScreen orderReturn={orderReturn} />;
}
