import { colors } from '@/theme';

import type { CatalogMedication, CatalogStatus, MedicationIngredientInfo, PrescriptionFilter, StockFilter } from './types';

/** inventory/page.jsx statusMap. */
export const STOCK_FILTER_STATUS: Record<StockFilter, CatalogStatus> = {
  stocked: 'stocked',
  not_stocked: 'not_stocked',
  low: 'low_stock',
  out: 'out_of_stock',
  expiring: 'expiring_soon',
};

/** The web select: placeholder "In Stock" (= stocked) plus these options. */
export const STOCK_FILTER_OPTIONS: { value: StockFilter; label: string }[] = [
  { value: 'stocked', label: 'In Stock' },
  { value: 'not_stocked', label: 'Not Added' },
  { value: 'low', label: 'Low Stock' },
  { value: 'out', label: 'Out of Stock' },
  { value: 'expiring', label: 'Expiring Soon (30 days)' },
];

export const PRESCRIPTION_FILTER_OPTIONS: { value: PrescriptionFilter; label: string }[] = [
  { value: '', label: 'All Types' },
  { value: 'true', label: 'Prescription Required' },
  { value: 'false', label: 'OTC' },
];

/** Backend thresholds: low = 0 < stock < 10, out = 0. */
export const LOW_STOCK_THRESHOLD = 10;

/**
 * Where an item stands for this pharmacy.
 *
 * The catalog endpoint cannot say "out of stock" directly: `isStocked` means stock > 0 and `stock` is
 * `stock || null`, so a zero-stock row and a never-added item look the same on both. What does differ is
 * `pharmacyId`, which is set only when an inventory row exists. So:
 *   no row                  -> not_added
 *   row with stock 0        -> out
 *   row with 0 < stock < 10 -> low
 *   otherwise               -> in_stock
 */
export type StockState = 'in_stock' | 'low' | 'out' | 'not_added';

export function stockState(item: Pick<CatalogMedication, 'isStocked' | 'stock' | 'pharmacyId'>): StockState {
  if (!item.isStocked) return item.pharmacyId != null ? 'out' : 'not_added';
  if ((item.stock ?? 0) < LOW_STOCK_THRESHOLD) return 'low';
  return 'in_stock';
}

/** inventory/page.jsx getStockBadge(item), with out of stock told apart from not added. */
export function stockBadge(item: Pick<CatalogMedication, 'isStocked' | 'stock' | 'pharmacyId'>): { label: string; bg: string; fg: string } {
  switch (stockState(item)) {
    case 'not_added':
      return { label: 'Not Added', bg: colors.gray100, fg: colors.gray600 };
    case 'out':
      return { label: 'Out of Stock', bg: colors.red100, fg: colors.red800 };
    case 'low':
      return { label: 'Low Stock', bg: colors.yellow100, fg: colors.yellow800 };
    default:
      return { label: 'In Stock', bg: colors.green100, fg: colors.green800 };
  }
}

/**
 * Plain-language regulatory class. The catalog `regulatoryClass` is null for much of the data, which the
 * screens used to show as "N/A"; `prescriptionRequired` is always present, so fall back to it.
 */
export function regulatoryLabel(item: Pick<CatalogMedication, 'regulatoryClass' | 'prescriptionRequired'>): string {
  switch (item.regulatoryClass) {
    case 'OTC':
      return 'OTC';
    case 'PRESCRIPTION_ONLY':
      return 'Prescription';
    case 'SCHEDULE_I':
    case 'SCHEDULE_II':
    case 'SCHEDULE_III':
    case 'SCHEDULE_IV':
    case 'SCHEDULE_V':
      return `Prescription · ${item.regulatoryClass.replace('SCHEDULE_', 'Schedule ')}`;
    case 'RESTRICTED':
      return 'Prescription · Restricted';
    default:
      return item.prescriptionRequired ? 'Prescription' : 'OTC';
  }
}

/**
 * P-10: reason codes for POST /medications/:id/adjust. The server rejects
 * anything else. RECEIVED is here for completeness; the explicit receive
 * route uses a positive delta and does not ask for it.
 */
export const ADJUST_REASON_CODES = [
  { value: 'RECEIVED', label: 'Received' },
  { value: 'DAMAGED', label: 'Damaged' },
  { value: 'EXPIRED', label: 'Expired' },
  { value: 'THEFT', label: 'Theft' },
  { value: 'COUNT_CORRECTION', label: 'Count correction' },
  { value: 'RETURNED', label: 'Returned' },
] as const;

export const ADJUST_REASON_LABEL: Record<string, string> = Object.fromEntries(
  ADJUST_REASON_CODES.map((r) => [r.value, r.label]),
);


export function daysUntil(date: string | Date): number {
  return Math.ceil((new Date(date).getTime() - Date.now()) / (1000 * 60 * 60 * 24));
}

/** inventory/page.jsx formatExpiryDate. */
export function expiryDisplay(date: string | null): { text: string; color: string; bold: boolean } {
  if (!date) return { text: 'Not set', color: colors.gray900, bold: false };
  const days = daysUntil(date);
  if (days < 0) return { text: 'Expired', color: colors.red600, bold: true };
  const text = new Date(date).toLocaleDateString();
  return days < 30 ? { text, color: colors.orange600, bold: true } : { text, color: colors.gray900, bold: false };
}

/** inventory/page.jsx formatIngredients (fallback when activeSubstances is empty). */
export function formatIngredientNames(ingredients: MedicationIngredientInfo[] | null | undefined): string {
  const names = (ingredients ?? []).map((i) => i.activeSubstanceName).filter((n): n is string => !!n);
  if (names.length === 0) return 'Not specified';
  if (names.length <= 2) return names.join(' / ');
  return `${names.slice(0, 2).join(', ')} +${names.length - 2} more`;
}

/** UTC calendar date, as the web's toISOString().split('T')[0]. */
export function isoDate(date: Date): string {
  return date.toISOString().split('T')[0] ?? '';
}
