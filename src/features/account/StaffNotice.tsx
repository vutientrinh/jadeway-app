import { useState } from 'react';
import * as Clipboard from 'expo-clipboard';
import { useMutation } from '@tanstack/react-query';
import { Text, View } from 'react-native';
import { webUrl } from '@/config/web';
import { logout } from '@/lib/api';
import { queryClient } from '@/lib/query-client';
import { Button, EmptyState, Screen } from '@/ui';
import { useTokens } from '@/theme/theme';
import { type } from '@/theme/tokens';

/** Full screen for staff accounts: the back office lives on the web. Nothing else is rendered for them. */
export function StaffNotice() {
  const tokens = useTokens();
  const [copied, setCopied] = useState(false);
  const signOut = useMutation({ mutationFn: logout, onSettled: () => { queryClient.clear(); } });
  const copy = async () => {
    try { await Clipboard.setStringAsync(webUrl); setCopied(true); } catch { setCopied(false); }
  };
  return <Screen>
    <EmptyState illustration="empty-queue" title="This account is for the back office"
      description="Staff accounts work on the web. Open the link below on a computer, or sign out to use the app as a shopper."
      action={<View style={{ gap: 12 }}>
        <Text selectable accessibilityLabel={`Back office address ${webUrl}`} style={[type.body, { color: tokens.foreground, textAlign: 'center', fontVariant: ['tabular-nums'] }]}>{webUrl}</Text>
        <Button title={copied ? 'Link copied' : 'Copy link'} icon={copied ? 'Check' : 'Link'} variant="secondary" onPress={() => { void copy(); }} />
        <Button title="Sign out" variant="ghost" loading={signOut.isPending} onPress={() => signOut.mutate()} />
      </View>} />
  </Screen>;
}
