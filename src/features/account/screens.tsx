import { useState } from 'react';
import Constants from 'expo-constants';
import { useRouter } from 'expo-router';
import { Text, View } from 'react-native';
import { ApiError, logout } from '@/lib/api';
import { queryClient } from '@/lib/query-client';
import { useNotificationPreferences } from '@/lib/preferences';
import { setThemePreference, useThemePreference, useTokens } from '@/theme/theme';
import { radius, type } from '@/theme/tokens';
import { AppHeader, BottomSheet, Button, EmptyState, ErrorState, IconTile, ListGroup, ListItem, PasswordToggle, Screen, SegmentedControl, Skeleton, Switch, TextField, type IconName } from '@/ui';
import { FormAlert } from '@/ui/auth';
import { brand } from '@/config/brand';
import { signOutAllDevices, useChangePassword, useRevokeSession, useSessions, useSignOutOthers } from './api';
import { deviceKind, lastActive, passwordErrors, type DeviceKind } from './logic';

function ChangePassword() {
  const tokens = useTokens();
  const change = useChangePassword();
  const [values, setValues] = useState({ currentPassword: '', newPassword: '', confirm: '' });
  const [show, setShow] = useState(false);
  const [touched, setTouched] = useState(false);
  const [done, setDone] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);
  const errors = touched ? passwordErrors(values) : {};
  const set = (key: keyof typeof values) => (text: string) => { setValues((current) => ({ ...current, [key]: text })); setDone(false); setFailure(null); };
  const submit = () => {
    setTouched(true);
    if (Object.keys(passwordErrors(values)).length > 0) return;
    change.mutate({ currentPassword: values.currentPassword, newPassword: values.newPassword }, {
      onSuccess: () => { setValues({ currentPassword: '', newPassword: '', confirm: '' }); setTouched(false); setDone(true); },
      onError: (error) => setFailure(error instanceof ApiError ? error.message : 'Your password could not be changed. Try again.'),
    });
  };
  return <View style={{ gap: 12 }}>
    <Text accessibilityRole="header" style={[type.caption, { color: tokens.mutedForeground }]}>Change password</Text>
    <FormAlert message={failure} />
    {done ? <Text accessibilityRole="alert" accessibilityLiveRegion="polite" style={[type.small, { color: tokens.success }]}>Password changed. Use it next time you sign in.</Text> : null}
    <TextField label="Current password" value={values.currentPassword} onChangeText={set('currentPassword')} error={errors.currentPassword} secureTextEntry={!show} autoCapitalize="none" autoComplete="current-password"
      trailing={<PasswordToggle visible={show} onToggle={() => setShow((value) => !value)} />} />
    <TextField label="New password" value={values.newPassword} onChangeText={set('newPassword')} error={errors.newPassword} hint="At least 8 characters." secureTextEntry={!show} autoCapitalize="none" autoComplete="new-password" />
    <TextField label="Confirm new password" value={values.confirm} onChangeText={set('confirm')} error={errors.confirm} secureTextEntry={!show} autoCapitalize="none" autoComplete="new-password" returnKeyType="go" onSubmitEditing={submit} />
    <Button title="Change password" loading={change.isPending} onPress={submit} />
  </View>;
}

const deviceIcon: Record<DeviceKind, IconName> = { phone: 'Smartphone', tablet: 'Tablet', desktop: 'Monitor', browser: 'Globe' };

function Sessions({ onSignOutAll }: { onSignOutAll: () => void }) {
  const tokens = useTokens();
  const sessions = useSessions();
  const revoke = useRevokeSession();
  const others = useSignOutOthers();
  const list = sessions.data ?? [];
  const otherCount = list.filter((item) => !item.current).length;
  return <View style={{ gap: 8 }}>
    <Text accessibilityRole="header" style={[type.caption, { color: tokens.mutedForeground }]}>Where you are signed in</Text>
    {sessions.isPending ? <View style={{ gap: 12 }}><Skeleton height={56} /><Skeleton height={56} /></View> : null}
    {sessions.isError ? <ErrorState message="Your devices could not be loaded." retry={() => { void sessions.refetch(); }} /> : null}
    {sessions.data ? <ListGroup>
      {list.map((item, index) => <ListItem key={item.id} inset dividerInset={68} divider={index < list.length - 1} leading={<IconTile icon={deviceIcon[deviceKind(item)]} tone={item.current ? 'success' : 'muted'} />}
        title={item.current ? 'This device' : item.device} subtitle={`${item.current ? 'Active now' : lastActive(item.lastActiveAt)} · ${item.location}`}
        trailing={item.current ? null : <Button title="Sign out" size="sm" variant="ghost" loading={revoke.isPending && revoke.variables === item.id} accessibilityLabel={`Sign out ${item.device}`} onPress={() => revoke.mutate(item.id)} />} />)}
    </ListGroup> : null}
    {sessions.data && otherCount === 0 ? <EmptyState icon="ShieldCheck" illustration={null} title="No other devices" description="Only this device is signed in to your account." /> : null}
    {revoke.isError || others.isError ? <Text accessibilityRole="alert" style={[type.small, { color: tokens.destructive }]}>That device could not be signed out. Try again.</Text> : null}
    {otherCount > 0 ? <Button title="Sign out other devices" variant="secondary" loading={others.isPending} onPress={() => others.mutate()} /> : null}
    <Button title="Sign out of all devices" variant="destructive" onPress={onSignOutAll} />
  </View>;
}

/** M-52 Security: change password and review where the account is signed in. PIN and biometrics come later. */
export function SecurityScreen() {
  const router = useRouter();
  const tokens = useTokens();
  const [confirmAll, setConfirmAll] = useState(false);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const signOutAll = async () => {
    setBusy(true); setFailed(false);
    try {
      await signOutAllDevices();
      await logout().catch(() => undefined);
      queryClient.clear();
      setConfirmAll(false);
      router.replace('/login');
    } catch {
      setFailed(true);
    } finally {
      setBusy(false);
    }
  };
  return <Screen>
    <AppHeader title="Security" onBack={() => router.back()} />
    <View style={{ width: '100%', maxWidth: 560, alignSelf: 'center', gap: 28, paddingTop: 8, paddingBottom: 32 }}>
      <ChangePassword />
      <Sessions onSignOutAll={() => setConfirmAll(true)} />
    </View>
    <BottomSheet visible={confirmAll} title="Sign out of all devices?" onClose={() => setConfirmAll(false)}>
      <Text style={[type.body, { color: tokens.mutedForeground }]}>This device and every other one will need your password to sign in again.</Text>
      {failed ? <Text accessibilityRole="alert" style={[type.small, { color: tokens.destructive }]}>Could not sign out. Check your connection and try again.</Text> : null}
      <Button title="Sign out everywhere" variant="destructive" loading={busy} onPress={() => { void signOutAll(); }} />
      <Button title="Cancel" variant="ghost" onPress={() => setConfirmAll(false)} />
    </BottomSheet>
  </Screen>;
}

/** Settings: appearance, notification preferences, about. */
export function SettingsScreen() {
  const router = useRouter();
  const tokens = useTokens();
  const { preference } = useThemePreference();
  const { preferences, loaded, update } = useNotificationPreferences();
  const version = Constants.expoConfig?.version ?? '1.0.0';
  return <Screen>
    <AppHeader title="Settings" onBack={() => router.back()} />
    <View style={{ width: '100%', maxWidth: 560, alignSelf: 'center', gap: 24, paddingTop: 8, paddingBottom: 32 }}>
      <View style={{ gap: 8 }}>
        <Text accessibilityRole="header" style={[type.caption, { color: tokens.mutedForeground }]}>Appearance</Text>
        <SegmentedControl label="Appearance" selected={preference} onChange={(value) => { if (value === 'system' || value === 'light' || value === 'dark') void setThemePreference(value); }}
          items={[{ key: 'system', label: 'Match device' }, { key: 'light', label: 'Light' }, { key: 'dark', label: 'Dark' }]} />
      </View>
      <View style={{ gap: 8 }}>
        <Text accessibilityRole="header" style={[type.caption, { color: tokens.mutedForeground }]}>Notifications</Text>
        {loaded ? <View style={{ gap: 4 }}>
          <Switch label="Orders and delivery" value={preferences.orders} onValueChange={(value) => update('orders', value)} />
          <Switch label="Wallet and payments" value={preferences.wallet} onValueChange={(value) => update('wallet', value)} />
          <Switch label="Offers and campaigns" value={preferences.promotions} onValueChange={(value) => update('promotions', value)} />
        </View> : <View style={{ gap: 12 }}><Skeleton height={24} style={{ borderRadius: radius.sm }} /><Skeleton height={24} /><Skeleton height={24} /></View>}
        <Text style={[type.small, { color: tokens.mutedForeground }]}>Saved on this device.</Text>
      </View>
      <ListGroup label="About">
        <ListItem inset dividerInset={68} leading={<IconTile icon="Info" tone="muted" />} title={brand.name} subtitle={`Version ${version}`} />
        <ListItem inset divider={false} chevron onPress={() => router.push('/me/help')} leading={<IconTile icon="CircleQuestionMark" tone="muted" />} title="Help" />
      </ListGroup>
    </View>
  </Screen>;
}
