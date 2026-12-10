import { useQueryClient } from '@tanstack/react-query';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { AlertTriangle, Archive, Calendar, CheckCircle, DollarSign, Info, Package, ShieldCheck, type LucideIcon } from 'lucide-react-native';
import { useState, type ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Toast from 'react-native-toast-message';

import { errorMessage, toApiError } from '@/api/errors';
import { Button, ChipGroup, DateField, EmptyState, Input, Screen, Sheet, Text } from '@/components/ui';
import { useCan } from '@/features/auth/store';
import { useIsOnline } from '@/lib/network';
import { colors, radius } from '@/theme';

import { inventoryKeys } from '../api';
import { ADJUST_REASON_CODES, daysUntil, isoDate, regulatoryLabel } from '../constants';
import { useAdjustStock, useApproveAdjustment, useDeleteInventoryItem, useReceiveStock, useUpsertInventoryItem } from '../hooks';
import type { AdjustReasonCode, CatalogMedication } from '../types';

type Mode = 'receive' | 'adjust' | 'price';

interface FormState {
  /** Receive: absolute quantity to add. Adjust: signed delta. */
  amount: string;
  reasonCode: AdjustReasonCode;
  note: string;
  batchNumber: string;
  expiryDate: string;
  price: string;
}

// Receiving stock has its own tab, so it is not offered as an adjustment reason.
const REASON_OPTIONS = ADJUST_REASON_CODES.filter((r) => r.value !== 'RECEIVED').map((r) => ({ value: r.value, label: r.label }));

/** InventoryForm.jsx validateField, split by mode. */
function validateReceive(form: FormState): string | undefined {
  if (form.amount === '' || Number(form.amount) <= 0) return 'Quantity must be greater than 0';
  if (!form.batchNumber.trim()) return 'Batch number is required';
  if (!form.expiryDate) return 'Expiry date is required';
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  if (new Date(form.expiryDate) < today) return 'Expiry date cannot be in the past';
  return undefined;
}

function validateAdjust(form: FormState): string | undefined {
  if (form.amount === '' || Number(form.amount) === 0) return 'Adjustment cannot be zero';
  if (!Number.isInteger(Number(form.amount))) return 'Adjustment must be a whole number';
  return undefined;
}

function validatePrice(form: FormState): string | undefined {
  if (!form.price || !(Number(form.price) > 0)) return 'Price must be greater than 0';
  return undefined;
}

function FormSection({ icon: Icon, title, description, children }: { icon: LucideIcon; title: string; description?: string; children: ReactNode }) {
  return (
    <View style={styles.section}>
      <View style={styles.sectionHeader}>
        <Icon size={16} color={colors.brandBlue} />
        <View style={styles.flex}>
          <Text size="base" weight="semibold" color={colors.brandBlue}>
            {title}
          </Text>
          {description ? (
            <Text size="xs" color={colors.gray600}>
              {description}
            </Text>
          ) : null}
        </View>
      </View>
      <View style={styles.sectionBody}>{children}</View>
    </View>
  );
}

export function InventoryFormScreen() {
  const { medicationId } = useLocalSearchParams<{ medicationId: string }>();
  const id = Number(medicationId);
  const queryClient = useQueryClient();
  const item = queryClient.getQueryData<CatalogMedication>(inventoryKeys.item(id));
  const router = useRouter();

  if (!item) {
    return (
      <Screen edges={[]}>
        <Stack.Screen options={{ title: 'Inventory' }} />
        <EmptyState icon={Package} title="Medication not loaded" description="Open this medication from the Inventory list." actionTitle="Back to Inventory" onAction={() => router.back()} />
      </Screen>
    );
  }
  return <InventoryForm item={item} />;
}

function InventoryForm({ item }: { item: CatalogMedication }) {
  const router = useRouter();
  const online = useIsOnline();
  const canApprove = useCan('inventory.adjust');
  const receive = useReceiveStock();
  const adjust = useAdjustStock();
  const approve = useApproveAdjustment();
  const upsert = useUpsertInventoryItem();
  const archive = useDeleteInventoryItem();

  const [mode, setMode] = useState<Mode>('receive');
  const [form, setForm] = useState<FormState>({
    amount: '',
    reasonCode: 'COUNT_CORRECTION',
    note: '',
    batchNumber: item.batchNumber ?? '',
    expiryDate: item.expiryDate ? isoDate(new Date(item.expiryDate)) : '',
    price: item.price != null ? String(item.price) : '',
  });
  const [error, setError] = useState<string | null>(null);
  const [confirmArchive, setConfirmArchive] = useState(false);
  /** Set when adjust returns APPROVAL_REQUIRED: the pending row id. */
  const [pendingAdjustment, setPendingAdjustment] = useState<number | null>(null);

  const pending = receive.isPending || adjust.isPending || upsert.isPending || approve.isPending;

  const setField = <K extends keyof FormState>(name: K, value: FormState[K]) => {
    setForm((f) => ({ ...f, [name]: value }));
    setError(null);
  };

  const days = form.expiryDate ? daysUntil(form.expiryDate) : null;
  const showStockValue = mode === 'receive' && Number(form.amount) > 0 && Number(form.price) > 0;
  const priceDelta = mode === 'price' && item.price ? ((Number(form.price) - item.price) / item.price) * 100 : null;

  const onSuccess = (msg: string) => {
    Toast.show({ type: 'success', text1: msg });
    router.back();
  };
  const onError = (err: unknown) => {
    const e = toApiError(err);
    // P-10: above the approval threshold the server refuses without moving
    // stock and returns the pending row id in details. Keep the screen open
    // and offer the manager an Approve button.
    if (e.code === 'APPROVAL_REQUIRED') {
      const details = (e.details ?? {}) as { adjustmentId?: number };
      setPendingAdjustment(details.adjustmentId ?? null);
      setError(e.message || 'This adjustment needs a manager to approve it. Stock has not changed.');
      return;
    }
    setError(errorMessage(err));
  };

  const submitReceive = () => {
    const v = validateReceive(form);
    if (v) return setError(v);
    const isNew = !item.isStocked;
    const priceNum = Number(form.price);
    if (isNew && !(priceNum > 0)) return setError('Price must be greater than 0');
    receive.mutate(
      {
        medicationId: item.medicationId,
        body: {
          quantity: parseInt(form.amount, 10),
          batchNumber: form.batchNumber.trim(),
          expiryDate: form.expiryDate,
          ...(isNew ? { price: priceNum } : {}),
        },
      },
      { onSuccess: () => onSuccess('Stock received'), onError },
    );
  };

  const submitAdjust = () => {
    const v = validateAdjust(form);
    if (v) return setError(v);
    adjust.mutate(
      {
        medicationId: item.medicationId,
        body: { delta: parseInt(form.amount, 10), reasonCode: form.reasonCode, note: form.note.trim() || undefined },
      },
      { onSuccess: () => onSuccess('Stock adjusted'), onError },
    );
  };

  const submitPrice = () => {
    const v = validatePrice(form);
    if (v) return setError(v);
    upsert.mutate(
      { medicationId: item.medicationId, body: { price: parseFloat(form.price) } },
      { onSuccess: () => onSuccess('Price updated'), onError },
    );
  };

  const doApprove = () => {
    if (pendingAdjustment == null) return;
    approve.mutate(
      { medicationId: item.medicationId, body: { adjustmentId: pendingAdjustment } },
      {
        onSuccess: () => {
          setPendingAdjustment(null);
          Toast.show({ type: 'success', text1: 'Adjustment approved' });
          router.back();
        },
        onError,
      },
    );
  };

  const doArchive = () =>
    archive.mutate(item.medicationId, {
      onSuccess: () => {
        setConfirmArchive(false);
        Toast.show({ type: 'success', text1: 'Medication archived' });
        router.back();
      },
      onError: (err) => {
        setConfirmArchive(false);
        Toast.show({ type: 'error', text1: errorMessage(err) || 'Failed to archive medication' });
      },
    });

  const expiryTone =
    days === null
      ? null
      : days < 0
        ? { bg: colors.red50, border: colors.red300, fg: colors.red800, icon: AlertTriangle, title: 'This medication has expired!', body: `Expired ${Math.abs(days)} days ago` }
        : days < 30
          ? { bg: colors.orange50, border: '#FDBA74', fg: '#7C2D12', icon: AlertTriangle, title: 'Expiring soon!', body: `Expires in ${days} days` }
          : days < 90
            ? { bg: colors.yellow50, border: colors.yellow300, fg: colors.yellow900, icon: Info, title: 'Approaching expiry', body: `Expires in ${days} days` }
            : { bg: colors.green50, border: colors.green300, fg: colors.green800, icon: CheckCircle, title: 'Good expiry date', body: `Expires in ${days} days` };

  const submitLabel = mode === 'receive' ? 'Receive Stock' : mode === 'adjust' ? 'Save Adjustment' : 'Update Price';
  const submit = mode === 'receive' ? submitReceive : mode === 'adjust' ? submitAdjust : submitPrice;

  return (
    <Screen edges={['bottom']}>
      <Stack.Screen options={{ title: item.isStocked ? 'Update Inventory' : 'Stock Medication' }} />

      <FormSection icon={Package} title="Medication Information" description="Select the medication to add to inventory">
        <View style={styles.medBox}>
          <Text weight="medium" color={colors.gray900}>
            {item.brandName || 'Unknown'}
          </Text>
          <Text size="xs" color={colors.gray600}>
            <Text size="xs" weight="bold" color={colors.gray600}>Active Substances:</Text> {item.activeSubstances}
          </Text>
          <Text size="xs" color={colors.gray600}>
            <Text size="xs" weight="bold" color={colors.gray600}>Manufacturer:</Text> {item.manufacturerName || 'Unknown'}
          </Text>
          <Text size="xs" color={colors.gray600}>
            <Text size="xs" weight="bold" color={colors.gray600}>Form:</Text> {item.form || 'Not specified'}
          </Text>
          <View style={styles.inline}>
            <Text size="xs" weight="bold" color={colors.gray600}>Regulatory Class:</Text>
            <View style={styles.classPill}>
              <Text size="xs" color={colors.blue800}>{regulatoryLabel(item)}</Text>
            </View>
          </View>
        </View>
      </FormSection>

      {item.isStocked ? (
        <View style={styles.tabs}>
          <TabButton label="Receive" active={mode === 'receive'} onPress={() => { setMode('receive'); setError(null); }} />
          <TabButton label="Adjust" active={mode === 'adjust'} onPress={() => { setMode('adjust'); setError(null); }} />
          <TabButton label="Price" active={mode === 'price'} onPress={() => { setMode('price'); setError(null); }} />
        </View>
      ) : null}

      {mode === 'receive' ? (
        <FormSection icon={DollarSign} title="Stock & Pricing">
          <View>
            <Input
              label="Quantity Received"
              required
              value={form.amount}
              onChangeText={(v) => setField('amount', v.replace(/\D/g, ''))}
              keyboardType="number-pad"
              placeholder="0"
              editable={!pending}
            />
          </View>
          {!item.isStocked ? (
            <Input
              label="Price per Unit (₦)"
              required
              value={form.price}
              onChangeText={(v) => setField('price', v.replace(/[^0-9.]/g, '').replace(/(\..*)\./g, '$1'))}
              keyboardType="decimal-pad"
              placeholder="0.00"
              editable={!pending}
            />
          ) : null}
          {showStockValue ? (
            <View style={styles.valueBox}>
              <Text size="xs" weight="medium" color={colors.gray700}>Total Stock Value:</Text>
              <Text size="xl" weight="bold" color={colors.green600}>
                ₦{(parseFloat(form.amount) * parseFloat(form.price)).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
              </Text>
            </View>
          ) : null}
        </FormSection>
      ) : null}

      {mode === 'adjust' ? (
        <FormSection icon={AlertTriangle} title="Stock Adjustment" description="Negative for shrink (damaged, theft, expiry). Positive for corrections.">
          <Input
            label="Adjustment (signed)"
            required
            value={form.amount}
            onChangeText={(v) => setField('amount', v.replace(/[^0-9-]/g, '').replace(/(?!^)-/g, ''))}
            keyboardType="numbers-and-punctuation"
            placeholder="-5 or 5"
            editable={!pending}
          />
          <View style={styles.field}>
            <Text weight="medium" color={colors.gray900}>Reason</Text>
            <ChipGroup options={REASON_OPTIONS} value={form.reasonCode} onChange={(v) => setField('reasonCode', v as AdjustReasonCode)} />
          </View>
          <Input
            label="Note (optional)"
            value={form.note}
            onChangeText={(v) => setField('note', v)}
            placeholder="e.g. 2 broken tablets"
            editable={!pending}
          />
          <View style={styles.note}>
            <Info size={14} color={colors.blue600} />
            <Text size="xs" color={colors.blue800} style={styles.flex}>
              Adjustments above the pharmacy`s approval threshold are sent to a manager. Stock does not change until then.
            </Text>
          </View>
        </FormSection>
      ) : null}

      {mode === 'price' ? (
        <FormSection icon={DollarSign} title="Price" description={`Current: ₦${(item.price ?? 0).toFixed(2)}`}>
          <Input
            label="New Price (₦)"
            required
            value={form.price}
            onChangeText={(v) => setField('price', v.replace(/[^0-9.]/g, '').replace(/(\..*)\./g, '$1'))}
            keyboardType="decimal-pad"
            placeholder="0.00"
            editable={!pending}
          />
          {priceDelta !== null && Math.abs(priceDelta) > 30 ? (
            <View style={styles.warn}>
              <AlertTriangle size={14} color={colors.orange600} />
              <Text size="xs" color={colors.orange600} style={styles.flex}>
                This is a {Math.abs(priceDelta).toFixed(0)}% change. Large price changes may need manager approval.
              </Text>
            </View>
          ) : null}
        </FormSection>
      ) : null}

      {mode === 'receive' ? (
        <FormSection icon={Calendar} title="Batch & Expiry Information">
          <Input
            label="Batch Number"
            required
            value={form.batchNumber}
            onChangeText={(v) => setField('batchNumber', v)}
            placeholder="e.g., LOT-2024-001"
            autoCapitalize="characters"
            editable={!pending}
          />
          <DateField label="Expiry Date" required value={form.expiryDate} onChange={(v) => setField('expiryDate', v)} minimumDate={new Date()} disabled={pending} />
          {expiryTone ? (
            <View style={[styles.expiryBox, { backgroundColor: expiryTone.bg, borderColor: expiryTone.border }]}>
              <expiryTone.icon size={16} color={expiryTone.fg} />
              <View style={styles.flex}>
                <Text weight="medium" color={expiryTone.fg}>{expiryTone.title}</Text>
                <Text size="xs" color={expiryTone.fg}>{expiryTone.body}</Text>
              </View>
            </View>
          ) : null}
        </FormSection>
      ) : null}

      {error ? (
        <View style={styles.errorBox} accessibilityRole="alert">
          <AlertTriangle size={16} color={colors.red600} />
          <Text color={colors.red600} style={styles.flex}>{error}</Text>
        </View>
      ) : null}

      {pendingAdjustment != null ? (
        canApprove ? (
          <View style={styles.approvalBox}>
            <View style={styles.rowBetween}>
              <ShieldCheck size={16} color={colors.green600} />
              <Text weight="medium" color={colors.green800} style={styles.flex}>
                Approve this adjustment as manager?
              </Text>
            </View>
            <Button title="Approve adjustment" variant="gradient" fullWidth loading={approve.isPending} disabled={!online} onPress={doApprove} />
          </View>
        ) : (
          <View style={styles.note}>
            <Info size={14} color={colors.blue600} />
            <Text size="xs" color={colors.blue800} style={styles.flex}>
              This adjustment is waiting for a manager to approve it. Stock has not changed.
            </Text>
          </View>
        )
      ) : null}

      {pendingAdjustment == null ? (
        <Button title={submitLabel} loadingTitle="Saving..." fullWidth size="lg" loading={pending} disabled={!online} onPress={submit} />
      ) : null}

      {item.isStocked && pendingAdjustment == null ? (
        <Button title="Archive Medication" icon={Archive} variant="ghost" fullWidth disabled={!online || pending} onPress={() => setConfirmArchive(true)} />
      ) : null}

      {!online ? (
        <Text size="xs" color={colors.orange600} align="center">
          {"You're offline. Inventory changes are disabled."}
        </Text>
      ) : null}

      <Sheet visible={confirmArchive} onClose={() => setConfirmArchive(false)} title="Archive Medication" locked={archive.isPending}>
        <View style={styles.deleteWarn}>
          <AlertTriangle size={20} color={colors.orange600} />
          <View style={styles.flex}>
            <Text weight="medium" color={colors.orange600}>
              Archive this medication?
            </Text>
            <Text size="xs" color={colors.orange600}>
              It will disappear from the inventory list. Sales and audit history keep the name. There is no self-service restore yet — contact Manzu support.
            </Text>
          </View>
        </View>
        <View style={styles.actions}>
          <Button title="Cancel" variant="secondary" style={styles.flex} disabled={archive.isPending} onPress={() => setConfirmArchive(false)} />
          <Button title="Archive" loadingTitle="Archiving..." variant="destructive" style={styles.flex} loading={archive.isPending} disabled={!online} onPress={doArchive} />
        </View>
      </Sheet>
    </Screen>
  );
}

function TabButton({ label, active, onPress }: { label: string; active: boolean; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} style={[styles.tab, active && styles.tabActive]} accessibilityRole="button" accessibilityState={{ selected: active }}>
      <Text size="sm" weight="semibold" color={active ? colors.white : colors.gray700}>
        {label}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, minWidth: 0 },
  inline: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  rowBetween: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  section: { backgroundColor: colors.white, borderWidth: 1, borderColor: colors.gray200, borderRadius: radius.lg, overflow: 'hidden' },
  sectionHeader: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 16, paddingVertical: 12, backgroundColor: colors.gray50, borderBottomWidth: 1, borderBottomColor: colors.gray200 },
  sectionBody: { padding: 16, gap: 16 },
  medBox: { gap: 4, padding: 12, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.gray300, backgroundColor: colors.gray50 },
  classPill: { paddingHorizontal: 8, paddingVertical: 2, borderRadius: 4, backgroundColor: colors.blue100 },
  tabs: { flexDirection: 'row', gap: 8 },
  tab: { flex: 1, paddingVertical: 10, alignItems: 'center', backgroundColor: colors.gray100, borderRadius: radius.lg },
  tabActive: { backgroundColor: colors.brandBlue },
  valueBox: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', padding: 12, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.green200, backgroundColor: colors.green50 },
  expiryBox: { flexDirection: 'row', alignItems: 'center', gap: 8, padding: 12, borderRadius: radius.lg, borderWidth: 1 },
  errorBox: { flexDirection: 'row', alignItems: 'center', gap: 8, padding: 12, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.red200, backgroundColor: colors.red50 },
  deleteWarn: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.orange200, backgroundColor: colors.orange50 },
  approvalBox: { gap: 8, padding: 12, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.green200, backgroundColor: colors.green50 },
  note: { flexDirection: 'row', gap: 6, padding: 8, borderRadius: radius.md, backgroundColor: colors.blue50 },
  warn: { flexDirection: 'row', gap: 6, padding: 8, borderRadius: radius.md, backgroundColor: colors.orange50 },
  field: { gap: 6 },
  actions: { flexDirection: 'row', gap: 12 },
});