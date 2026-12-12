import { useEffect, useState } from 'react';
import { Text, View } from 'react-native';
import { getItemAsync } from '@/lib/secure-storage';
import { Money, Skeleton, useTokens } from '@/ui';
import { radius, type } from '@/theme/tokens';
import { useWallet } from './api';
import { remainingMonthlyLimit } from './logic';

/** Available balance with an optional outgoing limit. Hidden for guests and on error. */
export function WalletStrip({ showOutgoingLimit = true }: { showOutgoingLimit?: boolean }) {
  const colors = useTokens();
  const wallet = useWallet();
  const [hidden, setHidden] = useState(false);
  useEffect(() => { void getItemAsync('wallet-balance-hidden').then((value) => setHidden(value === 'true')).catch(() => undefined); }, []);
  const box = { minHeight: 56, paddingVertical: 12, paddingHorizontal: 16, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.card, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 16 } as const;
  if (wallet.isLoading) return <View testID="wallet-strip-loading" style={box}><Skeleton width="38%" height={32} />{showOutgoingLimit ? <Skeleton width="38%" height={32} /> : null}</View>;
  const info = wallet.data;
  if (wallet.isError || !info) return null;
  const cell = (label: string, amount: string, align: 'flex-start' | 'flex-end') => <View style={{ flexShrink: 1, alignItems: align }}>
    <Text style={{ color: colors.mutedForeground, ...type.small }}>{label}</Text>
    {hidden ? <Text accessibilityLabel={`${label} hidden`} style={{ color: colors.foreground, ...type.h3 }}>••••••</Text> : <Money amount={amount} currency={info.currency} size="h3" countUp />}
  </View>;
  return <View style={box}>
    {cell('Available', info.availableBalance, 'flex-start')}
    {showOutgoingLimit ? cell('Limit left', remainingMonthlyLimit(info), 'flex-end') : null}
  </View>;
}
