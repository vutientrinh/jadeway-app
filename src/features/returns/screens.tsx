import { useRef, useState, type ReactNode } from 'react';
import { Alert, Image, Modal, Pressable, RefreshControl, ScrollView, Text, View } from 'react-native';
import { CameraView, useCameraPermissions } from 'expo-camera';
import * as ImagePicker from 'expo-image-picker';
import * as Haptics from 'expo-haptics';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { AppHeader, BottomBar, BottomSheet, Button, CatalogImage, Divider, EmptyState, ErrorState, Icon, Money, PressableScale, QuantityStepper, Radio, Screen, Skeleton, StatusBadge, TextField, useTokens } from '@/ui';
import { radius, type, withAlpha } from '@/theme/tokens';
import { formatDateTime } from '@/lib/dates';
import { ApiError } from '@/lib/api';
import { createIdempotencyKey } from '@/lib/idempotency';
import type { ReturnReason, ReturnRefundTo } from './types';
import { useReturnPhotos, type ReturnPhoto } from './photos';
import { useCancelReturn, useDeliveredOrders, useCreateReturn, useEscalateReturn, useReturn, useReturnMessage, useReturnable } from './api';
import { canSubmitReturn, maxReturnPhotos, photoUrl, reasonLabel, reasonOptions, refundTotal, returnHeadline, selectedItems, timelineLabel } from './logic';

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
  return <View>
    <Radio selected={selected} label={label} onSelect={() => { onPress(); void Haptics.selectionAsync().catch(() => undefined); }} />
    {hint ? <Text style={[type.small, { color: colors.mutedForeground, marginTop: -8, paddingBottom: 8, paddingLeft: 30 }]}>{hint}</Text> : null}
  </View>;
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
        <Button title="Done" variant="secondary" size="sm" accessibilityLabel="Close camera" onPress={onClose} />
        {permission?.granted ? <Pressable accessibilityRole="button" accessibilityLabel="Take photo" onPress={() => void shoot()} style={{ width: 72, height: 72, borderRadius: radius.full, borderWidth: 4, borderColor: '#fff', alignItems: 'center', justifyContent: 'center', opacity: busy ? 0.5 : 1 }}><View style={{ width: 54, height: 54, borderRadius: radius.full, backgroundColor: colors.primary }} /></Pressable> : <View style={{ width: 72 }} />}
        <View style={{ minWidth: 72 }} />
      </View>
    </View>
  </Modal>;
}

function AddTile({ icon, label, onPress }: { icon: 'Camera' | 'Image'; label: string; onPress: () => void }) {
  const colors = useTokens();
  return <PressableScale scaleTo={0.98} accessibilityRole="button" accessibilityLabel={label} onPress={onPress}
    style={({ pressed }) => ({ width: 72, height: 72, borderRadius: radius.md, borderWidth: 1, borderStyle: 'dashed', borderColor: colors.controlBorder, alignItems: 'center', justifyContent: 'center', backgroundColor: pressed ? colors.muted : colors.field })}>
    <Icon name={icon} size={24} color={colors.mutedForeground} />
  </PressableScale>;
}

/** One evidence photo: the picture, a progress bar while it uploads, a retry on failure, and remove. */
function PhotoTile({ photo, index, onRemove, onRetry }: { photo: ReturnPhoto; index: number; onRemove: () => void; onRetry: () => void }) {
  const colors = useTokens();
  return <View style={{ width: 72, height: 72 }}>
    <Image source={{ uri: photo.uri }} accessibilityLabel={`Photo ${index + 1}`} style={{ width: 72, height: 72, borderRadius: radius.md, backgroundColor: colors.muted, opacity: photo.status === 'done' ? 1 : 0.6 }} />
    {photo.status === 'uploading' ? <View accessibilityRole="progressbar" accessibilityLabel={`Uploading photo ${index + 1}`} accessibilityValue={{ min: 0, max: 100, now: Math.round(photo.progress * 100) }}
      style={{ position: 'absolute', left: 8, right: 8, bottom: 8, height: 4, borderRadius: radius.full, backgroundColor: colors.border, overflow: 'hidden' }}>
      <View style={{ width: `${Math.round(photo.progress * 100)}%`, height: 4, backgroundColor: colors.primary }} />
    </View> : null}
    {photo.status === 'error' ? <Pressable accessibilityRole="button" accessibilityLabel={`Retry photo ${index + 1}. ${photo.error ?? ''}`} onPress={onRetry}
      style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, borderRadius: radius.md, borderWidth: 1, borderColor: colors.destructive, alignItems: 'center', justifyContent: 'center', backgroundColor: withAlpha(colors.background, 0.7) }}>
      <Icon name="RotateCw" size={22} color={colors.destructive} />
    </Pressable> : null}
    <Pressable accessibilityRole="button" accessibilityLabel={`Remove photo ${index + 1}`} hitSlop={12} onPress={onRemove} style={{ position: 'absolute', top: -8, right: -8, width: 24, height: 24, borderRadius: radius.full, backgroundColor: colors.foreground, alignItems: 'center', justifyContent: 'center' }}><Icon name="X" size={14} color={colors.background} /></Pressable>
  </View>;
}

function NewReturnForm() {
  const { order: orderId = '' } = useLocalSearchParams<{ order?: string }>();
  const router = useRouter();
  const colors = useTokens();
  const returnable = useReturnable(orderId);
  const create = useCreateReturn();
  const [quantities, setQuantities] = useState<Record<string, number>>({});
  const [reason, setReason] = useState<ReturnReason>();
  const [comment, setComment] = useState('');
  const evidence = useReturnPhotos();
  const [pickError, setPickError] = useState<string>();
  const [refundTo, setRefundTo] = useState<ReturnRefundTo>('WALLET');
  const [camera, setCamera] = useState(false);
  const [barHeight, setBarHeight] = useState(0);
  // One key per distinct payload: a retry of the same form never creates a second return; an edited form gets a new key.
  const keyRef = useRef<{ signature: string; key: string }>({ signature: '', key: '' });
  const data = returnable.data;
  const items = selectedItems(quantities);
  const total = data ? refundTotal(data.items, quantities) : '0';
  const ready = canSubmitReturn({ items, reason, comment, photos: evidence.references, photosBusy: evidence.busy, photosFailed: evidence.failed });
  const notFound = returnable.error instanceof ApiError && returnable.error.status === 404;

  const submit = async () => {
    if (!reason || !ready) return;
    const input = { orderId, items, reason, comment: comment.trim() || undefined, photos: evidence.references, refundTo };
    const signature = JSON.stringify(input);
    if (keyRef.current.signature !== signature) keyRef.current = { signature, key: createIdempotencyKey() };
    try {
      const created = await create.mutateAsync({ ...input, idempotencyKey: keyRef.current.key });
      await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => undefined);
      router.replace({ pathname: '/returns/[id]', params: { id: created.id } });
    } catch { /* the error line below explains it; the button stays enabled */ }
  };
  const pickFromLibrary = async () => {
    setPickError(undefined);
    const free = maxReturnPhotos - evidence.photos.length;
    if (free <= 0) return;
    try {
      const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], allowsMultipleSelection: true, selectionLimit: free, quality: 0.8 });
      if (result.canceled) return;
      if (result.assets.length > free) setPickError(`You can add ${free} more photo${free === 1 ? '' : 's'}; the rest were skipped.`);
      evidence.add(result.assets.map((asset) => ({ uri: asset.uri, name: asset.fileName, type: asset.mimeType, size: asset.fileSize })));
    } catch { setPickError('Could not open your photos.'); }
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

        <Section title={`Photos (${evidence.photos.length}/${maxReturnPhotos})`}>
          <Text style={[type.small, { color: colors.mutedForeground }]}>Photos help the seller decide faster. JPG, PNG or WebP, up to 5 MB each.</Text>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 12 }}>
            {evidence.photos.map((photo, index) => <PhotoTile key={photo.id} photo={photo} index={index} onRemove={() => { evidence.remove(photo.id); setPickError(undefined); }} onRetry={() => evidence.retry(photo.id)} />)}
            {!evidence.full ? <>
              <AddTile icon="Camera" label="Add photo with camera" onPress={() => setCamera(true)} />
              <AddTile icon="Image" label="Choose photos from library" onPress={() => void pickFromLibrary()} />
            </> : null}
          </View>
          {pickError ? <Text accessibilityRole="alert" style={[type.small, { color: colors.destructive }]}>{pickError}</Text> : null}
          {evidence.failed ? <Text accessibilityRole="alert" style={[type.small, { color: colors.destructive }]}>{evidence.failureReason ?? 'A photo did not upload.'} Retry or remove it.</Text> : null}
        </Section>

        <Section title="Refund to">
          <View accessibilityRole="radiogroup">{refundOptions.map((option) => <Choice key={option.value} selected={refundTo === option.value} label={option.label} hint={option.hint} onPress={() => setRefundTo(option.value)} />)}</View>
        </Section>
        {create.isError ? <Text accessibilityRole="alert" style={[type.small, { color: colors.destructive }]}>{errorText}</Text> : null}
      </View> : null}
    </ScrollView>
    {data?.eligible ? <BottomBar amount={total} label="Refund" caption={items.length ? undefined : 'Pick at least one item'} action={{ title: 'Send return', onPress: () => void submit(), disabled: !ready, loading: create.isPending }} onHeight={setBarHeight} /> : null}
    <CameraModal visible={camera} onClose={() => setCamera(false)} onCapture={(uri) => { evidence.add([{ uri, type: 'image/jpeg' }]); setCamera(false); }} />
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
          {detail.photos.length ? <View style={{ gap: 8 }}>
            <Text style={[type.small, { color: colors.mutedForeground }]}>{detail.photos.length} {detail.photos.length === 1 ? 'photo' : 'photos'} attached</Text>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
              {detail.photos.map((photo, index) => <Image key={`${photoUrl(photo)}-${index}`} source={{ uri: photoUrl(photo) }} accessibilityLabel={`Return photo ${index + 1}`} style={{ width: 64, height: 64, borderRadius: radius.md, backgroundColor: colors.muted }} />)}
            </View>
          </View> : null}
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

/** No `?order=`: list the delivered orders that can still be returned (TASK-074 A-E6). */
function ReturnPicker() {
  const router = useRouter();
  const colors = useTokens();
  const orders = useDeliveredOrders();
  const list = (orders.data?.content ?? []).filter((order) => order.actions.includes('RETURN'));
  return <Screen refreshing={orders.isRefetching} onRefresh={() => { void orders.refetch(); }}>
    <AppHeader title="Return items" onBack={() => router.back()} />
    <View style={{ gap: 12, paddingTop: 8 }}>
      {orders.isPending ? <><Skeleton height={72} /><Skeleton height={72} /></> : null}
      {orders.isError ? <ErrorState message="Your orders could not be loaded." retry={() => { void orders.refetch(); }} /> : null}
      {orders.isSuccess && list.length === 0 ? <EmptyState icon="Package" title="No orders to return" description="Delivered orders you can still return show up here." action={<Button title="Go to my orders" variant="secondary" onPress={() => router.replace('/orders')} />} /> : null}
      {list.length ? <>
        <Text style={[type.body, { color: colors.mutedForeground }]}>Pick the order you want to return.</Text>
        {list.map((order) => <View key={order.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <CatalogImage uri={order.itemsPreview[0]?.imageUrl ?? ''} size={56} />
          <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
            <Text numberOfLines={1} style={[type.body, { color: colors.foreground, fontWeight: '600' }]}>{order.itemsPreview[0]?.name ?? order.orderNumber}</Text>
            <Text numberOfLines={1} style={[type.small, { color: colors.mutedForeground }]}>{order.orderNumber} · {order.itemCount} item{order.itemCount === 1 ? '' : 's'} · {order.seller.name}</Text>
          </View>
          <Button title="Return" size="sm" variant="secondary" accessibilityLabel={`Return items from order ${order.orderNumber}`} onPress={() => router.push({ pathname: '/returns/new', params: { order: order.id } })} />
        </View>)}
        <Button title="Go to my orders" variant="secondary" onPress={() => router.replace('/orders')} />
      </> : null}
    </View>
  </Screen>;
}

export function NewReturnScreen() {
  const { order = '' } = useLocalSearchParams<{ order?: string }>();
  return order ? <NewReturnForm /> : <ReturnPicker />;
}
