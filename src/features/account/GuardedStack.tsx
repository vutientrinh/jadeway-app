import { Stack } from 'expo-router';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { useAuthGuard } from '@/lib/auth-guard';
import { useAccountKind } from '@/lib/staff';
import { useTokens } from '@/theme/theme';
import { type } from '@/theme/tokens';
import { StaffNotice } from './StaffNotice';

/** Renders the navigator and hides protected routes from guests while `useAuthGuard` sends them to login. */
export function GuardedStack() {
  const guardBlocked = useAuthGuard();
  const account = useAccountKind();
  const tokens = useTokens();
  // Staff accounts get one screen and no navigator: no tab, link or deep link reaches a shopper route.
  if (account === 'staff') return <StaffNotice />;
  const blocked = guardBlocked || account === 'checking';
  return <View style={{ flex: 1, backgroundColor: tokens.background }}>
    <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: tokens.background } }}>
      <Stack.Screen name="(tabs)" />
    </Stack>
    {blocked ? <View accessibilityLiveRegion="polite" style={[StyleSheet.absoluteFill, { backgroundColor: tokens.background, alignItems: 'center', justifyContent: 'center', gap: 12 }]}>
      <ActivityIndicator color={tokens.primary} />
      <Text style={[type.small, { color: tokens.mutedForeground }]}>Checking your session…</Text>
    </View> : null}
  </View>;
}
