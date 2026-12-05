// manzu-b (med-version) routes/pharmacy.js banking / payouts / earnings routes.
// Order.pharmacyAmount and Payout.amount are Prisma Float → JSON numbers (0 when no rows).

export interface PayoutBucket {
  amount: number;
  count: number;
}

/** GET /api/pharmacy/payouts/summary — pharmacy-payouts.repository.js getPayoutSummary(). */
export interface PayoutSummaryResponse {
  message: string;
  /** COMPLETED orders with payoutStatus PENDING. */
  pending: PayoutBucket;
  processing: PayoutBucket;
  completed: PayoutBucket;
  failed: PayoutBucket;
  /** Pharmacy.recipientCode is set. */
  bankingConfigured: boolean;
}

/**
 * GET /banking/status — pharmacy-banking.service.js getBankingStatus().
 *
 * P-08 renames from the pre-audit shape: `hasSetup` → `hasActiveDestination`,
 * `accountNumber` → `bankAccountLast4` (the server now returns only the last
 * four digits, no masking string). `pendingChange` and `bankReviewRequired`
 * are new.
 */
export interface PendingBankChange {
  id: number;
  kind: 'SETUP' | 'UPDATE';
  status: 'PENDING' | 'REVIEW' | 'ACTIVE' | 'CANCELLED' | 'REJECTED';
  bankName: string;
  bankAccountLast4: string;
  accountName: string;
  nameMatch: 'MATCH' | 'PARTIAL' | 'MISMATCH';
  holdUntil: string;
}

export interface BankingStatus {
  /** Pharmacy.recipientCode is set — payouts can go out. */
  hasActiveDestination: boolean;
  bankName: string | null;
  /** Last four digits only; the full number never reaches the client. */
  bankAccountLast4: string | null;
  accountName: string | null;
  /** Pharmacy.bankReviewRequired — a REVIEW change cannot activate until an admin clears it. */
  bankReviewRequired: boolean;
  /** Open BankChange row (PENDING or REVIEW), or null. */
  pendingChange: PendingBankChange | null;
}


export interface Bank {
  name: string;
  code: string;
  slug: string;
}

/** GET /banking/banks — Paystack list; `[]` when Paystack fails. */
export interface BanksResponse {
  banks: Bank[];
}

/** POST /banking/verify (MANAGER). */
export interface VerifyAccountRequest {
  /** 10 digits. */
  accountNumber: string;
  bankCode: string;
}

export interface VerifyAccountResponse {
  message: string;
  accountName: string;
  accountNumber: string;
}

/** POST /banking/setup and PUT /banking/update (MANAGER). */
export interface BankAccountRequest extends VerifyAccountRequest {
  bankName: string;
}

export interface BankAccountResponse {
  message: string;
  accountName: string;
  accountNumber: string;
  bankName: string;
}

/** POST /banking/cancel-change. */
export interface CancelBankChangeRequest {
  changeId: number;
}

export interface CancelBankChangeResponse {
  message: string;
  change: {
    id: number;
    kind: 'SETUP' | 'UPDATE';
    status: 'PENDING' | 'REVIEW' | 'ACTIVE' | 'CANCELLED' | 'REJECTED';
    bankName: string;
    bankAccountLast4: string;
    accountName: string;
    nameMatch: 'MATCH' | 'PARTIAL' | 'MISMATCH';
    holdUntil: string;
  } | null;
}

export type PayoutStatus = 'PENDING' | 'PROCESSING' | 'COMPLETED' | 'FAILED';

/** Raw Prisma Payout row. */
export interface Payout {
  id: number;
  pharmacyId: number;
  amount: number;
  orderIds: number[];
  status: PayoutStatus;
  reference: string;
  initiatedAt: string;
  completedAt: string | null;
  failureReason: string | null;
}

/** GET /payouts/history?page&limit. */
export interface PayoutHistoryResponse {
  message: string;
  payouts: Payout[];
  pagination: { page: number; limit: number; total: number; totalPages: number };
}

/** Raw Prisma Order row (COMPLETED + PAID + payoutStatus PENDING); only the fields the UI reads. */
export interface PendingPayoutOrder {
  id: number;
  createdAt: string;
  filledAt: string | null;
  totalPrice: number;
  platformFee: number | null;
  pharmacyAmount: number | null;
}

/** GET /orders/pending-payout. */
export interface PendingPayoutResponse {
  message: string;
  orders: PendingPayoutOrder[];
  summary: { totalOrders: number; totalAmount: number };
}

export type EarningsPeriod = 'week' | 'month' | 'year';

/** GET /earnings/analytics?period — COMPLETED orders by filledAt, COMPLETED payouts by completedAt. */
export interface EarningsAnalytics {
  message: string;
  period: EarningsPeriod;
  totalEarnings: number;
  totalPaid: number;
  /** totalEarnings − totalPaid; can be negative. */
  pendingPayout: number;
  orderCount: number;
  payoutCount: number;
}
