import { useState } from 'react';
import { Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useTokens } from '@/theme/theme';
import { type } from '@/theme/tokens';
import { AppHeader, BottomSheet, Button, EmptyState, ErrorState, Icon, IconButton, ListItem, Screen, Skeleton, StatusBadge, Switch, TextField } from '@/ui';
import { FormAlert } from '@/ui/auth';
import { useAddresses, useDeleteAddress, useSaveAddress } from './api';
import { addressErrors, emptyAddressDraft, type AddressDraft } from './logic';
import type { Address } from './types';

const message = (error: unknown) => (error instanceof Error ? error.message : 'Something went wrong. Try again.');

/** Add / edit form in a bottom sheet. `editing` null = new address. */
function AddressSheet({ visible, editing, isFirst, onClose }: { visible: boolean; editing: Address | null; isFirst: boolean; onClose: () => void }) {
  const save = useSaveAddress();
  const [draft, setDraft] = useState<AddressDraft>(emptyAddressDraft);
  const [shown, setShown] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);
  // Re-seed whenever the sheet opens for a different target.
  const [seed, setSeed] = useState<string | null>(null);
  const target = visible ? (editing?.id ?? 'new') : null;
  if (target !== seed) {
    setSeed(target); setShown(false); setFailure(null);
    if (target) setDraft(editing ? { recipient: editing.recipient, phone: editing.phone, address: editing.address, isDefault: editing.isDefault } : { ...emptyAddressDraft, isDefault: isFirst });
  }
  const errors = shown ? addressErrors(draft) : {};
  const set = (key: 'recipient' | 'phone' | 'address') => (value: string) => setDraft((current) => ({ ...current, [key]: value }));
  const submit = () => {
    setShown(true); setFailure(null);
    if (Object.keys(addressErrors(draft)).length) return;
    const input = { recipient: draft.recipient.trim(), phone: draft.phone.trim(), address: draft.address.trim(), isDefault: draft.isDefault };
    save.mutate({ id: editing?.id, input }, { onSuccess: onClose, onError: (error) => setFailure(message(error)) });
  };
  return <BottomSheet visible={visible} title={editing ? 'Edit address' : 'Add address'} onClose={onClose}>
    <TextField label="Recipient" value={draft.recipient} onChangeText={set('recipient')} error={errors.recipient} autoComplete="name" />
    <TextField label="Phone" value={draft.phone} onChangeText={set('phone')} error={errors.phone} keyboardType="phone-pad" autoComplete="tel" />
    <TextField label="Address" value={draft.address} onChangeText={set('address')} error={errors.address} autoComplete="street-address" />
    {editing?.isDefault || isFirst ? null : <Switch label="Use as default address" value={draft.isDefault} onValueChange={(isDefault) => setDraft((current) => ({ ...current, isDefault }))} />}
    <FormAlert message={failure} />
    <Button title={editing ? 'Save changes' : 'Save address'} loading={save.isPending} onPress={submit} />
  </BottomSheet>;
}

export function AddressesScreen() {
  const router = useRouter();
  const tokens = useTokens();
  const query = useAddresses();
  const save = useSaveAddress();
  const remove = useDeleteAddress();
  const [sheet, setSheet] = useState<{ editing: Address | null } | null>(null);
  const [confirming, setConfirming] = useState<Address | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const list = query.data ?? [];
  const openAdd = () => setSheet({ editing: null });
  return <Screen refreshing={query.isRefetching} onRefresh={() => { void query.refetch(); }}>
    <AppHeader title="Addresses" onBack={() => router.back()} right={list.length ? <IconButton icon="Plus" accessibilityLabel="Add address" onPress={openAdd} /> : undefined} />
    {query.isPending ? <View style={{ gap: 20, paddingTop: 16 }}>{[0, 1, 2].map((key) => <View key={key} style={{ gap: 8 }}><Skeleton width="45%" height={18} /><Skeleton width="85%" height={14} /></View>)}</View> : null}
    {query.isError ? <ErrorState message="Saved addresses could not be loaded." retry={() => { void query.refetch(); }} /> : null}
    {query.data?.length === 0 ? <EmptyState illustration="empty-addresses" title="No saved addresses" description="Add a delivery address now and pick it at checkout." action={<Button title="Add address" icon="Plus" onPress={openAdd} />} /> : null}
    {list.length ? <View style={{ paddingTop: 4 }}>
      <FormAlert message={actionError} />
      {list.map((address, index) => <View key={address.id}>
        <ListItem divider={false} leading={<Icon name="MapPin" size={20} color={tokens.mutedForeground} />} title={address.recipient} subtitle={`${address.phone}\n${address.address}`} trailing={address.isDefault ? <StatusBadge status="DEFAULT" label="Default" tone="info" icon="Star" /> : undefined} />
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, paddingLeft: 32, paddingBottom: 12 }}>
          <Button title="Edit" size="sm" variant="secondary" accessibilityLabel={`Edit address for ${address.recipient}`} onPress={() => setSheet({ editing: address })} />
          {address.isDefault ? null : <Button title="Set default" size="sm" variant="secondary" accessibilityLabel={`Set address for ${address.recipient} as default`} loading={save.isPending && save.variables?.id === address.id} onPress={() => { setActionError(null); save.mutate({ id: address.id, input: { isDefault: true } }, { onError: (error) => setActionError(message(error)) }); }} />}
          <Button title="Delete" size="sm" variant="ghost" accessibilityLabel={`Delete address for ${address.recipient}`} onPress={() => { setActionError(null); setConfirming(address); }} />
        </View>
        {index < list.length - 1 ? <View style={{ height: 1, backgroundColor: tokens.border }} /> : null}
      </View>)}
    </View> : null}
    <AddressSheet visible={Boolean(sheet)} editing={sheet?.editing ?? null} isFirst={list.length === 0} onClose={() => setSheet(null)} />
    <BottomSheet visible={Boolean(confirming)} title="Delete this address?" onClose={() => setConfirming(null)}>
      <Text style={[type.body, { color: tokens.mutedForeground }]}>{confirming ? `${confirming.recipient}, ${confirming.address}` : ''}</Text>
      {confirming?.isDefault && list.length > 1 ? <Text style={[type.small, { color: tokens.mutedForeground }]}>Your next saved address becomes the default.</Text> : null}
      <FormAlert message={remove.isError ? message(remove.error) : null} />
      <Button title="Delete address" variant="destructive" loading={remove.isPending} onPress={() => { if (confirming) remove.mutate(confirming.id, { onSuccess: () => setConfirming(null) }); }} />
      <Button title="Keep address" variant="secondary" onPress={() => setConfirming(null)} />
    </BottomSheet>
  </Screen>;
}
