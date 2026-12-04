import { useRef, useState, type ReactNode } from 'react';
import { Alert, Image, Modal, Pressable, RefreshControl, ScrollView, Text, View } from 'react-native';
import { CameraView, useCameraPermissions } from 'expo-camera';
import * as Haptics from 'expo-haptics';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { AppHeader, BottomBar, BottomSheet, Button, CatalogImage, Divider, EmptyState, ErrorState, Icon, Money, QuantityStepper, Screen, Skeleton, StatusBadge, TextField, useTokens } from '@/ui';
import { radius, type } from '@/theme/tokens';
import { formatDateTime } from '@/lib/dates';
import { ApiError } from '@/lib/api';
import { createIdempotencyKey } from '@/lib/idempotency';
import type { ReturnReason, ReturnRefundTo } from '@web/features/commerce/types';
import { useCancelReturn, useCreateReturn, useEscalateReturn, useReturn, useReturnMessage, useReturnable } from './api';
import { canSubmitReturn, maxReturnPhotos, photoName, reasonLabel, reasonOptions, refundTotal, returnHeadline, selectedItems, timelineLabel } from './logic';

const refundOptions: { value: ReturnRefundTo; label: string; hint: string }[] = [
  { value: 'WALLET', label: 'Jadeway wallet', hint: 'Instant once the seller confirms receipt' },
  { value: 'ORIGINAL', label: 'Original payment method', hint: 'May take a few days' },
];

function Section({ title, children }: { title: string; children: ReactNode }) {
  const colors = useTokens();
  return <View style={{ gap: 12 }}>
    <View style={{ marginHorizontal: -16 }}><Divider /></View>
    <Text accessibilityRole="header" style={[type.h3, { color: colors.foreground }]}>{title}</Text>
    {children}
  </View>;
}

function Choice({ selected, label, hint, onPress }: { selected: boolean; label: string; hint?: string; onPress: () => void }) {
  const colors = useTokens();
  return <Pressable accessibilityRole="radio" accessibilityState={{ selected }} onPress={() => { onPress(); void Haptics.selectionAsync().catch(() => undefined); }} style={({ pressed }) => ({ minHeight: 48, flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 8, marginHorizontal: -8, borderRadius: radius.md, backgroundColor: pressed ? colors.muted : 'transparent' })}>
    <Icon name={selected ? 'CircleDot' : 'Circle'} size={20} color={selected ? colors.primary : colors.input} />
    <View style={{ flex: 1 }}>
      <Text style={[type.body, { color: colors.foreground }]}>{label}</Text>
      {hint ? <Text style={[type.small, { color: colors.mutedForeground }]}>{hint}</Text> : null}
    </View>
  </Pressable>;
}

/** Full-screen camera. The photo's file name is what the return carries (the mock stores names). */
function CameraModal({ visible, onClose, onCapture }: { visible: boolean; onClose: () => void; onCapture: (uri: string) => void }) {
  const colors = useTokens();
  const [permission, requestPermission] = useCameraPermissions();
  const camera = useRef<CameraView>(null);
  const [busy, setBusy] = useState(false);
  const shoot = async () => {
    if (busy) return;
    setBusy(true);
    try {
      const picture = await camera.current?.takePictureAsync({ quality: 0.5 });
      if (picture?.uri) { onCapture(picture.uri); void Haptics.selectionAsync().catch(() => undefined); }
    } catch { Alert.alert('Could not take the photo', 'Try again.'); }
    setBusy(false);
  };
  return <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
    <View style={{ flex: 1, backgroundColor: '#000' }}>
      {permission?.granted ? <CameraView ref={camera} style={{ flex: 1 }} facing="back" /> : <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', gap: 16, padding: 24 }}>
        <Text style={[type.body, { color: '#fff', textAlign: 'center' }]}>Jadeway needs the camera to attach photos of the item.</Text>
        <Button title="Allow camera" onPress={() => void requestPermission()} />
      </View>}
      <View style={{ position: 'absolute', left: 0, right: 0, bottom: 0, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: 24, paddingBottom: 40 }}>
        <Pressable accessibilityRole="button" accessibilityLabel="Close camera" onPress={onClose} style={{ minWidth: 72, minHeight: 48, justifyContent: 'center' }}><Text style={[type.body, { color: '#fff' }]}>Done</Text></Pressable>
        {permission?.granted ? <Pressable accessibilityRole="button" accessibilityLabel="Take photo" onPress={() => void shoot()} style={{ width: 72, height: 72, borderRadius: radius.full, borderWidth: 4, borderColor: '#fff', alignItems: 'center', justifyContent: 'center', opacity: busy ? 0.5 : 1 }}><View style={{ width: 54, height: 54, borderRadius: radius.full, backgroundColor: colors.primary }} /></Pressable> : <View style={{ width: 72 }} />}
        <View style={{ minWidth: 72 }} />
      </View>
    </View>
  </Modal>;
}

export function NewReturnScreen() {
  const { order: orderId = '' } = useLocalSearchParams<{ order?: string }>();
  const router = useRouter();
  const colors = useTokens();
  const returnable = useReturnable(orderId);
  const create = useCreateReturn();
  const [quantities, setQuantities] = useState<Record<string, number>>({});
  const [reason, setReason] = useState<ReturnReason>();
  const [comment, setComment] = useState('');
  const [photos, setPhotos] = useState<string[]>([]);
  const [refundTo, setRefundTo] = useState<ReturnRefundTo>('WALLET');
  const [camera, setCamera] = useState(false);
  const [barHeight, setBarHeight] = useState(0);
  // One key per distinct payload: a retry of the same form never creates a second return; an edited form gets a new key.
  const keyRef = useRef<{ signature: string; key: string }>({ signature: '', key: '' });
  const data = returnable.data;
  const items = selectedItems(quantities);
  const total = data ? refundTotal(data.items, quantities) : '0';
  const ready = canSubmitReturn({ items, reason, comment, photos });
  const notFound = returnable.error instanceof ApiError && returnable.error.status === 404;

  const submit = async () => {
    if (!reason || !ready) return;
    const input = { orderId, items, reason, comment: comment.trim() || undefined, photos: photos.map(photoName), refundTo };
    const signature = JSON.stringify(input);
    if (keyRef.current.signature !== signature) keyRef.current = { signature, key: createIdempotencyKey() };
    try {
      const created = await create.mutateAsync({ ...input, idempotencyKey: keyRef.current.key });
      await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => undefined);
      router.replace({ pathname: '/returns/[id]', params: { id: created.id } });
    } catch { /* the error line below explains it; the button stays enabled */ }
  };
  const errorText = create.error instanceof ApiError && (create.error.status === 422 || create.error.status === 409) ? create.error.message : 'Could not send your return. Try again.';

  return <Screen scroll={false} style={{ padding: 0 }} edges={data?.eligible ? ['top', 'left', 'right'] : undefined}>
    <View style={{ paddingHorizontal: 16 }}><AppHeader title="Return items" onBack={() => router.back()} /></View>
    <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ padding: 16, paddingBottom: data?.eligible ? barHeight + 16 : 32, flexGrow: 1 }}>
      {returnable.isLoading ? <View style={{ gap: 12 }}><Skeleton height={72} /><Skeleton height={72} /><Skeleton height={160} /></View> : null}
      {returnable.isError ? notFound
        ? <EmptyState icon="PackageSearch" title="Order not found" description="It may belong to another account." action={<Button title="Go to my orders" variant="secondary" onPress={() => router.replace('/orders')} />} />
        : <ErrorState message="Could not check whether this order can be returned." retry={() => void returnable.refetch()} /> : null}
      {data && !data.eligible ? <EmptyState icon="PackageX" title="This order can’t be returned" description={data.reason ?? 'The return window has passed or every item is already in a return.'} action={<Button title="Back to the order" variant="secondary" onPress={() => router.replace({ pathname: '/orders/[id]', params: { id: orderId } })} />} /> : null}
      {data?.eligible ? <View style={{ gap: 24 }}>
        <View style={{ gap: 12 }}>
          <Text accessibilityRole="header" style={[type.h3, { color: colors.foreground }]}>What are you returning?</Text>
          {data.windowEndsAt ? <Text style={[type.small, { color: colors.mutedForeground }]}>Return window ends {formatDateTime(data.windowEndsAt)}</Text> : null}
          {data.items.map((item) => {
            const value = quantities[item.orderItemId] ?? 0;
            return <View key={item.orderItemId} style={{ flexDirection: 'row', gap: 12, alignItems: 'center' }}>
              <CatalogImage uri={item.imageUrl} size={56} />
              <View style={{ flex: 1, gap: 2 }}>
                <Text numberOfLines={2} style={[type.body, { color: colors.foreground }]}>{item.name}</Text>
                <Text numberOfLines={1} style={[type.small, { color: colors.mutedForeground }]}>{item.variantLabel ? `${item.variantLabel} · ` : ''}up to {item.maxQuantity}</Text>
                <Money amount={item.unitPrice} size="small" />
              </View>
              <QuantityStepper value={value} min={0} max={item.maxQuantity} onChange={(next) => setQuantities((current) => ({ ...current, [item.orderItemId]: next }))} />
            </View>;
          })}
        </View>

        <Section title="Why are you returning it?">
          <View accessibilityRole="radiogroup">{reasonOptions.map((option) => <Choice key={option.value} selected={reason === option.value} label={option.label} onPress={() => setReason(option.value)} />)}</View>
          <TextField label={reason === 'OTHER' ? 'Tell us more (required)' : 'Comment (optional)'} value={comment} onChangeText={setComment} multiline maxLength={500} placeholder="What went wrong?" style={{ minHeight: 72, textAlignVertical: 'top' }} />
        </Section>

        <Section title={`Photos (${photos.length}/${maxReturnPhotos})`}>
          <Text style={[type.small, { color: colors.mutedForeground }]}>Photos help the seller decide faster.</Text>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 12 }}>
            {photos.map((uri, index) => <View key={`${uri}-${index}`} style={{ width: 72, height: 72 }}>
              <Image source={{ uri }} accessibilityLabel={`Photo ${index + 1}`} style={{ width: 72, height: 72, borderRadius: radius.md, backgroundColor: colors.muted }} />
              <Pressable accessibilityRole="button" accessibilityLabel={`Remove photo ${index + 1}`} hitSlop={8} onPress={() => setPhotos((current) => current.filter((_, position) => position !== index))} style={{ position: 'absolute', top: -8, right: -8, width: 24, height: 24, borderRadius: radius.full, backgroundColor: colors.foreground, alignItems: 'center', justifyContent: 'center' }}><Icon name="X" size={14} color={colors.background} /></Pressable>
            </View>)}
            {photos.length < maxReturnPhotos ? <Pressable accessibilityRole="button" accessibilityLabel="Add photo with camera" onPress={() => setCamera(true)} style={({ pressed }) => ({ width: 72, height: 72, borderRadius: radius.md, borderWidth: 1, borderStyle: 'dashed', borderColor: colors.input, alignItems: 'center', justifyContent: 'center', backgroundColor: pressed ? colors.muted : 'transparent' })}><Icon name="Camera" size={24} color={colors.mutedForeground} /></Pressable> : null}
          </View>
        </Section>

        <Section title="Refund to">
          <View accessibilityRole="radiogroup">{refundOptions.map((option) => <Choice key={option.value} selected={refundTo === option.value} label={option.label} hint={option.hint} onPress={() => setRefundTo(option.value)} />)}</View>
        </Section>
        {create.isError ? <Text accessibilityRole="alert" style={[type.small, { color: colors.destructive }]}>{errorText}</Text> : null}
      </View> : null}
    </ScrollView>
    {data?.eligible ? <BottomBar amount={total} label="Refund" caption={items.length ? undefined : 'Pick at least one item'} action={{ title: 'Send return', onPress: () => void submit(), disabled: !ready, loading: create.isPending }} onHeight={setBarHeight} /> : null}
    <CameraModal visible={camera} onClose={() => setCamera(false)} onCapture={(uri) => setPhotos((current) => current.length < maxReturnPhotos ? [...current, uri] : current)} />
  </Screen>;
}

export function ReturnDetailScreen() {
  const { id = '' } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const colors = useTokens();
  const query = useReturn(id);
  const cancel = useCancelReturn();
  const message = useReturnMessage();
  const escalate = useEscalateReturn();
  const [sheet, setSheet] = useState<'cancel' | 'escalate' | null>(null);
  const [note, setNote] = useState('');
  const [text, setText] = useState('');
  const detail = query.data;
  const notFound = query.error instanceof ApiError && query.error.status === 404;
  const can = (action: 'CANCEL' | 'ESCALATE' | 'MESSAGE') => Boolean(detail?.actions.includes(action));
  const headline = detail ? returnHeadline(detail.status) : null;

  const send = async () => {
    if (!detail || !text.trim()) return;
    await message.mutateAsync({ id: detail.id, text: text.trim() });
    setText('');
  };
  const confirmCancel = async () => { if (!detail) return; await cancel.mutateAsync(detail.id); setSheet(null); };
  const confirmEscalate = async () => { if (!detail || !note.trim()) return; await escalate.mutateAsync({ id: detail.id, note: note.trim() }); setNote(''); setSheet(null); };

  return <Screen scroll={false} style={{ padding: 0 }}>
    <View style={{ paddingHorizontal: 16 }}><AppHeader title="Return" onBack={() => router.back()} /></View>
    <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ padding: 16, paddingBottom: 32, flexGrow: 1 }} refreshControl={<RefreshControl refreshing={query.isRefetching} onRefresh={() => void query.refetch()} tintColor={colors.primary} colors={[colors.primary]} />}>
      {query.isLoading ? <View style={{ gap: 12, paddingTop: 8 }}><Skeleton width={96} height={24} /><Skeleton width="70%" height={28} /><Skeleton height={160} /><Skeleton height={120} /></View> : null}
      {query.isError ? notFound
        ? <EmptyState icon="PackageSearch" title="Return not found" description="It may belong to another account." action={<Button title="Go to my orders" variant="secondary" onPress={() => router.replace('/orders')} />} />
        : <ErrorState message="Could not load this return." retry={() => void query.refetch()} /> : null}
      {detail && headline ? <View style={{ gap: 24, paddingTop: 8 }}>
        <View style={{ gap: 8, alignItems: 'flex-start' }}>
          <StatusBadge status={detail.status} />
          <Text accessibilityRole="header" style={[type.h2, { color: colors.foreground }]}>{headline.title}</Text>
          <Text style={[type.body, { color: colors.mutedForeground }]}>{headline.hint}</Text>
          <Text style={[type.small, { color: colors.mutedForeground }]}>{detail.returnNumber} · {detail.seller.name} · order {detail.orderNumber}</Text>
          {detail.status === 'REQUESTED' && detail.sellerDeadline ? <Text style={[type.small, { color: colors.warning }]}>Seller answers by {formatDateTime(detail.sellerDeadline)}</Text> : null}
        </View>

        {detail.status === 'REJECTED' && detail.rejectionReason ? <Section title="Seller’s reason"><Text style={[type.body, { color: colors.foreground }]}>{detail.rejectionReason}</Text></Section> : null}

        {detail.dispute ? <Section title="Dispute">
          <Text style={[type.body, { color: colors.foreground }]}>{detail.dispute.note}</Text>
          {detail.dispute.outcome ? <Text style={[type.small, { color: colors.mutedForeground }]}>Support decided: {detail.dispute.outcome === 'REFUND' ? 'refund' : 'release to the seller'}{detail.dispute.decisionNote ? ` · ${detail.dispute.decisionNote}` : ''}</Text> : <Text style={[type.small, { color: colors.mutedForeground }]}>Opened {formatDateTime(detail.dispute.openedAt)}</Text>}
        </Section> : null}

        <Section title={`Items (${detail.items.length})`}>
          {detail.items.map((item) => <View key={item.orderItemId} style={{ flexDirection: 'row', gap: 12, alignItems: 'center' }}>
            <CatalogImage uri={item.imageUrl} size={56} />
            <View style={{ flex: 1, gap: 2 }}>
              <Text numberOfLines={2} style={[type.body, { color: colors.foreground }]}>{item.name}</Text>
              <Text style={[type.small, { color: colors.mutedForeground }]}>{item.variantLabel ? `${item.variantLabel} · ` : ''}{item.quantity} × <Money amount={item.unitPrice} size="small" tone="muted" /></Text>
            </View>
          </View>)}
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' }}>
            <Text style={[type.body, { color: colors.foreground, fontWeight: '600' }]}>Refund</Text>
            <Money amount={detail.refundAmount} size="h3" />
          </View>
          <Text style={[type.small, { color: colors.mutedForeground }]}>Reason: {reasonLabel(detail.reason)} · to {detail.refundTo === 'WALLET' ? 'your wallet' : 'the original payment method'}{detail.refund ? ` · ${detail.refund.status === 'SUCCEEDED' ? 'paid' : 'pending'}` : ''}</Text>
          {detail.comment ? <Text style={[type.small, { color: colors.foreground }]}>“{detail.comment}”</Text> : null}
          {detail.photos.length ? <Text style={[type.small, { color: colors.mutedForeground }]}>{detail.photos.length} {detail.photos.length === 1 ? 'photo' : 'photos'} attached</Text> : null}
        </Section>

        <Section title="Status">
          {[...detail.timeline].sort((a, b) => Date.parse(b.at) - Date.parse(a.at)).map((event, index) => <View key={`${event.at}-${event.status}-${index}`} style={{ gap: 2 }}>
            <Text style={[type.body, { color: colors.foreground }]}>{timelineLabel(event.status)}</Text>
            <Text style={[type.small, { color: colors.mutedForeground }]}>{formatDateTime(event.at)}{event.note ? ` · ${event.note}` : ''}</Text>
          </View>)}
        </Section>

        <Section title="Messages">
          {detail.messages.length === 0 ? <Text style={[type.small, { color: colors.mutedForeground }]}>No messages yet.</Text> : detail.messages.map((entry) => {
            const mine = entry.from === 'SHOPPER';
            return <View key={entry.id} style={{ alignSelf: mine ? 'flex-end' : 'flex-start', maxWidth: '85%', gap: 2, padding: 12, borderRadius: radius.md, backgroundColor: mine ? colors.primary : colors.muted }}>
              <Text style={[type.caption, { color: mine ? colors.primaryForeground : colors.mutedForeground }]}>{mine ? 'You' : entry.from === 'SELLER' ? detail.seller.name : 'Jadeway support'} · {formatDateTime(entry.at)}</Text>
              <Text style={[type.body, { color: mine ? colors.primaryForeground : colors.foreground }]}>{entry.text}</Text>
            </View>;
          })}
          {can('MESSAGE') ? <View style={{ gap: 8 }}>
            <TextField label="Message" value={text} onChangeText={setText} multiline maxLength={500} placeholder="Write to the seller" style={{ minHeight: 48, textAlignVertical: 'top' }} />
            {message.isError ? <Text accessibilityRole="alert" style={[type.small, { color: colors.destructive }]}>Could not send the message. Try again.</Text> : null}
            <Button title="Send" variant="secondary" disabled={!text.trim()} loading={message.isPending} onPress={() => void send().catch(() => undefined)} />
          </View> : null}
        </Section>

        {can('CANCEL') || can('ESCALATE') ? <View style={{ gap: 12 }}>
          {can('ESCALATE') ? <Button title="Ask support to review" onPress={() => { escalate.reset(); setSheet('escalate'); }} /> : null}
          {can('CANCEL') ? <Button title="Withdraw request" variant="secondary" onPress={() => { cancel.reset(); setSheet('cancel'); }} /> : null}
        </View> : null}
      </View> : null}
    </ScrollView>

    <BottomSheet visible={sheet === 'cancel'} title="Withdraw this return?" onClose={() => setSheet(null)}>
      <Text style={[type.body, { color: colors.foreground }]}>The seller will be told you changed your mind. You can’t reopen it, but you can start a new return while the window is open.</Text>
      {cancel.isError ? <Text accessibilityRole="alert" style={[type.small, { color: colors.destructive }]}>Could not withdraw. Try again.</Text> : null}
      <Button title="Withdraw request" variant="destructive" loading={cancel.isPending} onPress={() => void confirmCancel().catch(() => undefined)} />
    </BottomSheet>
    <BottomSheet visible={sheet === 'escalate'} title="Ask support to review" onClose={() => setSheet(null)}>
      <Text style={[type.small, { color: colors.mutedForeground }]}>Tell support why the seller’s decision is wrong. Support decides: refund or release.</Text>
      <TextField label="Your note" value={note} onChangeText={setNote} multiline maxLength={500} style={{ minHeight: 96, textAlignVertical: 'top' }} />
      {escalate.isError ? <Text accessibilityRole="alert" style={[type.small, { color: colors.destructive }]}>Could not send to support. Try again.</Text> : null}
      <Button title="Send to support" disabled={!note.trim()} loading={escalate.isPending} onPress={() => void confirmEscalate().catch(() => undefined)} />
    </BottomSheet>
  </Screen>;
}
