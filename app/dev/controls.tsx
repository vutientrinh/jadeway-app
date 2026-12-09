/** Dev-only preview of every control in every state (mobile twin of web `/dev/controls`), for screenshots. */
import { useState } from 'react';
import { Redirect } from 'expo-router';
import { Text, View } from 'react-native';
import { AppHeader, Button, Checkbox, IconButton, PickerSheet, Radio, Screen, SegmentedControl, SelectField, Switch, Textarea, TextField, PasswordToggle, Icon, useTokens } from '@/ui';
import { type } from '@/theme/tokens';
import { useThemePreference } from '@/theme/theme';

const variants = ['primary', 'secondary', 'soft', 'ghost', 'destructive', 'link'] as const;
const queues = [{ key: 'all', label: 'All', count: 12 }, { key: 'new', label: 'New', count: 3 }, { key: 'packed', label: 'Packed' }, { key: 'shipped', label: 'Shipped', count: 4 }, { key: 'done', label: 'Delivered' }, { key: 'returns', label: 'Returns', count: 1 }];
const methods = [{ value: 'wallet', label: 'Wallet', icon: 'Wallet' as const }, { value: 'vietqr', label: 'VietQR', icon: 'QrCode' as const }, { value: 'card', label: 'Card', icon: 'CreditCard' as const }, { value: 'remove', label: 'Remove method', icon: 'Trash' as const, destructive: true }];

function Group({ title, children }: { title: string; children: React.ReactNode }) {
  const tokens = useTokens();
  return <View style={{ gap: 12, paddingVertical: 16 }}><Text accessibilityRole="header" style={[type.caption, { color: tokens.mutedForeground, textTransform: 'uppercase' }]}>{title}</Text>{children}</View>;
}

export default function ControlsPreview() {
  const tokens = useTokens();
  const { colorScheme, setThemePreference } = useThemePreference();
  const [tab, setTab] = useState('all');
  const [checked, setChecked] = useState(true);
  const [radio, setRadio] = useState('a');
  const [enabled, setEnabled] = useState(true);
  const [method, setMethod] = useState<string | undefined>('wallet');
  const [picker, setPicker] = useState(false);
  const [name, setName] = useState('');
  if (!__DEV__) return <Redirect href="/" />;
  return <Screen>
    <AppHeader title="Controls v3" subtitle={`${colorScheme} · DESIGN.md §4.1`} onBack right={<IconButton icon={colorScheme === 'dark' ? 'Sun' : 'Moon'} accessibilityLabel="Toggle theme" onPress={() => void setThemePreference(colorScheme === 'dark' ? 'light' : 'dark')} />} />
    <Group title="Buttons: rest">{variants.map((variant) => <Button key={variant} title={variant} variant={variant} icon={variant === 'link' ? undefined : 'Plus'} />)}</Group>
    <Group title="Buttons: sm, disabled, loading">
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>{variants.map((variant) => <Button key={variant} title={variant} variant={variant} size="sm" />)}</View>
      <Button title="Disabled" disabled />
      <Button title="Disabled" variant="secondary" disabled />
      <Button title="Loading" loading />
      <Button title="Loading" variant="secondary" loading />
    </Group>
    <Group title="IconButton">
      <View style={{ flexDirection: 'row', gap: 8 }}>{(['ghost', 'secondary', 'soft', 'primary'] as const).map((variant) => <IconButton key={variant} variant={variant} icon="Bell" accessibilityLabel={`${variant} bell`} />)}<IconButton icon="ShoppingCart" badge="3" accessibilityLabel="Cart" /><IconButton icon="Bell" disabled accessibilityLabel="Disabled" /></View>
    </Group>
    <Group title="Fields">
      <TextField label="Full name" placeholder="Nguyen Van A" value={name} onChangeText={setName} hint="As on your ID" />
      <TextField label="Search" placeholder="Search products" leading={<Icon name="Search" size={20} color={tokens.mutedForeground} />} />
      <TextField label="Password" secureTextEntry defaultValue="secret" trailing={<PasswordToggle visible={false} onToggle={() => undefined} />} />
      <TextField label="Amount" keyboardType="numeric" defaultValue="250000" trailing={<Text style={{ color: tokens.mutedForeground }}>₫</Text>} />
      <TextField label="Invalid" defaultValue="abc" error="Enter a valid phone number" />
      <TextField label="Read-only" defaultValue="Jadeway Wallet" readOnly />
      <TextField label="Disabled" defaultValue="Locked" editable={false} />
      <Textarea label="Note" placeholder="Anything we should know?" />
      <SelectField label="Payment method" value={methods.find((item) => item.value === method)?.label} onPress={() => setPicker(true)} open={picker} />
      <SelectField label="Empty select" placeholder="Choose a bank" onPress={() => setPicker(true)} />
      <SelectField label="Select with error" error="Choose a method" onPress={() => setPicker(true)} />
    </Group>
    <Group title="SegmentedControl (sliding pill)"><SegmentedControl label="Orders" items={queues} selected={tab} onChange={setTab} /></Group>
    <Group title="Checkbox · Radio · Switch">
      <Checkbox label="Save this card" checked={checked} onChange={setChecked} />
      <Checkbox label="Unchecked" checked={false} onChange={() => undefined} />
      <Checkbox label="Some items" checked={false} indeterminate onChange={() => undefined} />
      <Checkbox label="Disabled" checked disabled onChange={() => undefined} />
      <Radio label="Standard delivery" selected={radio === 'a'} onSelect={() => setRadio('a')} />
      <Radio label="Express delivery" selected={radio === 'b'} onSelect={() => setRadio('b')} />
      <Switch label="Payment alerts" value={enabled} onValueChange={setEnabled} />
      <Switch label="Disabled" value={false} disabled onValueChange={() => undefined} />
    </Group>
    <Group title="Picker sheet"><Button title="Open picker" variant="secondary" icon="ChevronDown" onPress={() => setPicker(true)} /></Group>
    <PickerSheet visible={picker} title="Payment method" options={methods} value={method} onClose={() => setPicker(false)} onSelect={(next) => setMethod(next === 'remove' ? undefined : next)} />
  </Screen>;
}
