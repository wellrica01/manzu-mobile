/**
 * Reason codes for POST /pharmacy/sales/:id/void and /refund.
 * Mirrors VOID_REASONS and REFUND_REASONS in pharmacy-sales.service.js.
 * The server rejects anything else with 400 VALIDATION_ERROR.
 */
export const VOID_REASONS = [
  { value: 'MISTAKE', label: 'Mistake' },
  { value: 'CUSTOMER_CANCELLED', label: 'Customer cancelled' },
  { value: 'WRONG_ITEM', label: 'Wrong item' },
  { value: 'OTHER', label: 'Other' },
] as const;
export type VoidReasonCode = (typeof VOID_REASONS)[number]['value'];

export const REFUND_REASONS = [
  { value: 'MISTAKE', label: 'Mistake' },
  { value: 'DAMAGED', label: 'Damaged item' },
  { value: 'CUSTOMER_RETURN', label: 'Customer return' },
  { value: 'OTHER', label: 'Other' },
] as const;
export type RefundReasonCode = (typeof REFUND_REASONS)[number]['value'];