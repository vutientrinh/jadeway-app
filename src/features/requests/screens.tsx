import { useRef, useState } from 'react';
import { Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { ApiError, apiRequest } from '@/lib/api';
import { createIdempotencyKey } from '@/lib/idempotency';
import { formatDateTime } from '@/lib/dates';
import { AppHeader, Button, ContactChips, EmptyState, ErrorState, InfoCard, ListItem, Money, Screen, SegmentedTabs, Skeleton, StatusBadge, TextField, useTokens } from '@/ui';
import { InitialsAvatar } from '@/ui/auth';
import { type } from '@/theme/tokens';
import { AmountKeypad } from '@/ui/amount-keypad';
import { useContacts } from '@/lib/contacts';
import type { Recipient } from '@/features/wallet/types';
import { useCreateRequest, useMoneyRequests, useRequestAction } from './api';
import type { MoneyRequest } from './types';
import { requestAmountError, sendParamsForRequest } from './logic';

function messageOf(cause: unknown, fallback: string) {
  if (cause instanceof ApiError && cause.status === 409) return 'This request was already answered. Pull to refresh.';
  return cause instanceof Error ? cause.message : fallback;
}

function Alert({ message }: { message: string }) {
  const colors = useTokens();
  return message ? <Text accessibilityRole="alert" style={{ color: colors.destructive, ...type.small }}>{message}</Text> : null;
}

function RequestRow({ request, last, busy, onAccept, onDecline, onCancel }: { request: MoneyRequest; last: boolean; busy: boolean; onAccept: () => void; onDecline: () => void; onCancel: () => void }) {
  const incoming = request.direction === 'INCOMING';
  const pending = request.status === 'PENDING';
  const who = request.counterparty.maskedName;
  return <View>
    <ListItem divider={!pending && !last} title={incoming ? `${who} asks for` : `You asked ${who}`} subtitle={[formatDateTime(request.createdAt), request.note].filter(Boolean).join(' · ')}
      accessibilityLabel={`${incoming ? 'Request from' : 'Request to'} ${who}, ${request.amount} dong, ${request.status.toLowerCase()}`}
      leading={<InitialsAvatar name={who} size={40} />}
      trailing={<View style={{ alignItems: 'flex-end', gap: 4 }}><Money amount={request.amount} />{pending ? null : <StatusBadge status={request.status} />}</View>} />
    {pending ? <View style={{ flexDirection: 'row', gap: 8, paddingHorizontal: 16, paddingBottom: 12 }}>
      {incoming ? <>
        <View style={{ flex: 1 }}><Button title="Decline" variant="secondary" size="sm" disabled={busy} onPress={onDecline} /></View>
        <View style={{ flex: 1 }}><Button title="Accept and pay" size="sm" loading={busy} onPress={onAccept} /></View>
      </> : <View style={{ flex: 1 }}><Button title="Cancel request" variant="secondary" size="sm" loading={busy} onPress={onCancel} /></View>}
    </View> : null}
  </View>;
}

export function RequestsScreen() {
  const router = useRouter(); const colors = useTokens();
  const [direction, setDirection] = useState<MoneyRequest['direction']>('INCOMING');
  const query = useMoneyRequests(direction);
  const accept = useRequestAction('accept'); const decline = useRequestAction('decline'); const cancel = useRequestAction('cancel');
  const [error, setError] = useState(''); const [busyId, setBusyId] = useState('');
  const back = () => (router.canGoBack() ? router.back() : router.replace('/(tabs)/wallet'));
  const run = async (action: typeof accept, request: MoneyRequest, then?: () => void) => {
    setError(''); setBusyId(request.id);
    try { await action.mutateAsync(request.id); then?.(); } catch (cause) { setError(messageOf(cause, 'Could not update this request.')); } finally { setBusyId(''); }
  };
  const items = query.data ?? [];
  return <Screen refreshing={query.isRefetching} onRefresh={() => { void query.refetch(); }}>
    <AppHeader title="Requests" onBack={back} right={<Button title="New" size="sm" variant="secondary" accessibilityLabel="New money request" onPress={() => router.push('/wallet/request-new')} />} />
    <View style={{ gap: 16, paddingTop: 16 }}>
      <SegmentedTabs label="Request direction" selected={direction} onChange={(value) => { setDirection(value as MoneyRequest['direction']); setError(''); }} items={[{ key: 'INCOMING', label: 'Received' }, { key: 'OUTGOING', label: 'Sent' }]} />
      <Alert message={error} />
      {query.isPending ? <View style={{ gap: 12 }}><Skeleton height={64} /><Skeleton height={64} /><Skeleton height={64} /></View> : null}
      {query.isError ? <ErrorState message="Requests could not be loaded." retry={() => { void query.refetch(); }} /> : null}
      {query.data && items.length === 0 ? <EmptyState icon="HandCoins" illustration={null} title={direction === 'INCOMING' ? 'No requests for you' : 'You have not asked for money yet'} description={direction === 'INCOMING' ? 'When someone asks you for money, it shows up here.' : 'Ask a contact to pay you back in a few taps.'} action={<Button title="Request money" variant="secondary" onPress={() => router.push('/wallet/request-new')} />} /> : null}
      {query.data && items.length === 0 ? <InfoCard title="How requests work" numbered items={[{ icon: 'UserSearch', text: 'Ask a friend to pay you.' }, { icon: 'Bell', text: 'They get a notification and accept or decline.' }, { icon: 'Wallet', text: 'The money arrives in your wallet.' }]} /> : null}
      {items.length ? <View style={{ marginHorizontal: -16, backgroundColor: colors.card }}>
        {items.map((request, index) => <RequestRow key={request.id} request={request} last={index === items.length - 1} busy={busyId === request.id}
          onAccept={() => void run(accept, request, () => router.push({ pathname: '/wallet/send', params: sendParamsForRequest(request) }))}
          onDecline={() => void run(decline, request)} onCancel={() => void run(cancel, request)} />)}
      </View> : null}
    </View>
  </Screen>;
}

type Step = 'contact' | 'amount' | 'done';

export function NewRequestScreen() {
  const router = useRouter(); const colors = useTokens();
  const contacts = useContacts(); const create = useCreateRequest();
  const [step, setStep] = useState<Step>('contact');
  const [from, setFrom] = useState<Recipient | null>(null);
  const [amount, setAmount] = useState(''); const [note, setNote] = useState(''); const [error, setError] = useState('');
  const key = useRef(createIdempotencyKey());
  const [phone, setPhone] = useState(''); const [looking, setLooking] = useState(false);
  const choose = (contact: Recipient) => { setFrom(contact); setStep('amount'); edit(); };
  const findByPhone = async () => {
    setError(''); setLooking(true);
    try { choose(await apiRequest<Recipient>(`/wallets/recipients/lookup?q=${encodeURIComponent(phone.replace(/\D/g, ''))}`)); }
    catch (cause) { setError(cause instanceof ApiError && cause.status === 404 ? 'No wallet uses this phone number.' : messageOf(cause, 'Could not find this person.')); }
    finally { setLooking(false); }
  };
  const amountError = requestAmountError(amount);
  const edit = () => { key.current = createIdempotencyKey(); setError(''); };
  const back = () => { if (step === 'amount') setStep('contact'); else router.back(); setError(''); };
  const submit = async () => {
    if (!from || amountError) { setError(amountError ?? 'Choose who to ask.'); return; }
    try { await create.mutateAsync({ fromUserId: from.userId, amount, note, key: key.current }); setStep('done'); }
    catch (cause) { setError(messageOf(cause, 'Could not send the request. You can retry safely.')); }
  };

  if (step === 'done') return <Screen><View style={{ gap: 16, paddingTop: 48, alignItems: 'center' }}>
    <Text accessibilityRole="header" style={{ color: colors.foreground, ...type.h2 }}>Request sent</Text>
    <Money amount={amount} size="display" />
    <Text style={{ color: colors.mutedForeground, ...type.body, textAlign: 'center' }}>{from?.maskedName} will see it in their requests.</Text>
    <View style={{ alignSelf: 'stretch', gap: 8 }}>
      <Button title="View requests" onPress={() => router.replace('/wallet/request')} />
      <Button title="Done" variant="secondary" onPress={() => router.replace('/(tabs)/wallet')} />
    </View>
  </View></Screen>;

  return <Screen><AppHeader title="Request money" onBack={back} />
    <View style={{ gap: 16, paddingTop: 16 }}>
      {step === 'contact' ? <>
        <Text style={{ color: colors.mutedForeground, ...type.small }}>Who should pay you?</Text>
        <TextField label="Phone number" value={phone} onChangeText={(value) => { setPhone(value); setError(''); }} keyboardType="phone-pad" placeholder="09…" returnKeyType="search" onSubmitEditing={() => { if (phone.trim()) void findByPhone(); }} />
        <Alert message={error} />
        <Button title="Find person" loading={looking} disabled={!phone.trim()} onPress={() => void findByPhone()} />
        {contacts.isLoading ? <View style={{ gap: 8 }}><Skeleton height={56} /><Skeleton height={56} /></View> : null}
        {contacts.isError ? <ErrorState message="Could not load your contacts." retry={() => void contacts.refetch()} /> : null}
        {contacts.data?.length === 0 ? <Text style={{ color: colors.mutedForeground, ...type.small }}>People you send money to will show up here.</Text> : null}
        {contacts.data?.length ? <View style={{ gap: 8 }}><Text accessibilityRole="header" style={{ color: colors.mutedForeground, ...type.caption }}>Recent</Text><ContactChips contacts={contacts.data} onPress={(userId) => { const contact = contacts.data?.find((item) => item.userId === userId); if (contact) choose(contact); }} /></View> : null}
        <InfoCard items={[{ icon: 'ShieldCheck', text: 'They can accept or decline. Nothing moves until they accept.' }]} />
      </> : null}
      {step === 'amount' && from ? <>
        <ListItem divider={false} title={from.maskedName} subtitle={from.maskedPhone} leading={<InitialsAvatar name={from.maskedName} size={40} />} trailing={<Button title="Change" variant="ghost" onPress={() => setStep('contact')} />} />
        <View style={{ alignItems: 'center', paddingVertical: 8 }}><Money amount={amount || '0'} size="display" tone={amount ? 'default' : 'muted'} /></View>
        <AmountKeypad amount={amount} setAmount={setAmount} onEdit={edit} />
        <TextField label="Note (optional)" value={note} onChangeText={(value) => { setNote(value); edit(); }} maxLength={120} placeholder="What is it for?" />
        {amount ? <Alert message={amountError ?? ''} /> : null}
        <Alert message={error} />
        <Button title="Send request" loading={create.isPending} disabled={Boolean(amountError)} onPress={() => void submit()} />
      </> : null}
    </View>
  </Screen>;
}
