import { ArrowLeftRight, Banknote, CreditCard, type LucideIcon } from 'lucide-react-native';

import { colors } from '@/theme';

import type { SalePaymentMethod } from './types';

export interface PaymentMethodMeta {
  method: SalePaymentMethod;
  label: string;
  icon: LucideIcon;
  /** Accent used by display-only tiles and list icons. */
  color: string;
}

/** Single source of truth for the payment methods the POS can take. Order here is the order everywhere. */
export const PAYMENT_METHODS: readonly PaymentMethodMeta[] = [
  { method: 'CASH', label: 'Cash', icon: Banknote, color: colors.green600 },
  { method: 'CARD', label: 'Card', icon: CreditCard, color: colors.blue600 },
  { method: 'TRANSFER', label: 'Transfer', icon: ArrowLeftRight, color: colors.purple600 },
];

/** Looks up a method by the stored string. Unknown or legacy values return undefined; callers fall back to the raw text. */
export function paymentMethodMeta(method: string | null | undefined): PaymentMethodMeta | undefined {
  const key = (method ?? '').toUpperCase();
  return PAYMENT_METHODS.find((m) => m.method === key);
}
