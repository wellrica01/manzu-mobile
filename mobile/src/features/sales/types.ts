// Shapes from manzu-b (med-version): routes/pharmacy.js POST/GET /sales and GET /sales/export,
// domains/pharmacy/sales/*, prisma `Sale { id, pharmacyId, items Json, total Float, paymentMethod String, createdAt }`.
// P-09 added receiptNo, totalKobo and status; the client sends no price/name on a sale
// (the server prices it from inventory and echoes back the receipt).

export type SalePaymentMethod = 'CASH' | 'CARD' | 'TRANSFER';

/**
 * One element of `Sale.items` (JSON). The server now stores price/name snapshots in
 * SaleItem rows, but the legacy JSON column still carries whatever was posted, so
 * price/name are optional on reads. On writes the client sends only medicationId
 * and quantity.
 */
export interface SaleItem {
  medicationId: number;
  quantity: number;
  price?: number;
  name?: string;
}

export type SaleStatus = 'COMPLETED' | 'VOIDED' | 'REFUNDED';

export interface Sale {
  id: number;
  pharmacyId: number;
  /** Prisma Json: not validated by the backend, so read it defensively (see saleItems()). */
  items: SaleItem[] | null;
  total: number;
  /** Plain String column (no server-side allow-list). The app sends CASH, CARD or TRANSFER; older rows are CASH or CARD only. */
  paymentMethod: string;
  createdAt: string;
  /** P-09: gapless per pharmacy, server-issued. Absent on pre-P-09 rows. */
  receiptNo?: number;
  /** P-09: COMPLETED / VOIDED / REFUNDED. Absent on pre-P-09 rows. */
  status?: SaleStatus;
  /** P-09: integer kobo for new readers. Absent on pre-P-09 rows. */
  totalKobo?: number;
}

/**
 * POST /api/pharmacy/sales. The server prices every line from inventory; the client
 * sends only medicationId + quantity. `total` is an integrity check: if it differs
 * from the server total the sale is refused with TOTAL_MISMATCH. The Idempotency-Key
 * goes in the header (see recordSale in api.ts), not in this body.
 */
export interface RecordSaleRequest {
  items: { medicationId: number; quantity: number }[];
  total: number;
  paymentMethod: SalePaymentMethod;
}

export interface RecordSaleResponse {
  message: string;
  sale: Sale;
}

export interface SalesStats {
  /** Only sent to actors with sales.view.all; staff who see only their own sales get no revenue figures. */
  totalRevenue?: number;
  cashSales: number;
  cardSales: number;
  /** Absent on backends that predate the Transfer method; read as 0. */
  transferSales?: number;
}

export interface SalesResponse {
  message: string;
  sales: Sale[];
  pagination: { page: number; limit: number; total: number; pages: number };
  stats: SalesStats;
}

/** GET /api/pharmacy/sales. Dates are YYYY-MM-DD and read as UTC days by the backend. `date` wins over the range. */
export interface SalesQuery {
  page?: number;
  limit?: number;
  date?: string;
  startDate?: string;
  endDate?: string;
  paymentMethod?: SalePaymentMethod;
  minAmount?: string;
  maxAmount?: string;
}

/** GET /api/pharmacy/sales/export ignores page/limit/amounts. */
export type SalesExportQuery = Pick<SalesQuery, 'date' | 'startDate' | 'endDate' | 'paymentMethod'>;

/** sales-history/page.jsx filter state. */
export interface SalesFilters {
  date: string;
  startDate: string;
  endDate: string;
  paymentMethod: '' | SalePaymentMethod;
  minAmount: string;
  maxAmount: string;
}

// ---------------------------------------------------------------------------
// P-09 sub-features: void, refund, lookup, shifts.
// ---------------------------------------------------------------------------

/** POST /pharmacy/sales/:id/void. */
export interface VoidSaleRequest {
  reasonCode: string;
  note?: string;
}

export interface VoidSaleResponse {
  message: string;
  sale: {
    id: number;
    receiptNo: number | null;
    status: SaleStatus;
    voidedAt: string;
    voidReason: string;
  };
}

/** POST /pharmacy/sales/:id/refund. */
export interface RefundLineInput {
  medicationId: number;
  /** 1..original quantity for this medication. */
  quantity: number;
  /** Default true. False = damaged/customer keeps; the server does not restock. */
  restock?: boolean;
}

export interface RefundSaleRequest {
  lines: RefundLineInput[];
  reasonCode: string;
  note?: string;
}

export interface RefundSaleResponse {
  message: string;
  /** Number, not string — distinct from shift kobo fields below. */
  refundTotalKobo: number;
  full: boolean;
  original: { id: number; receiptNo: number | null; status: SaleStatus };
}

/** GET /pharmacy/sales/lookup?receipt=. */
export interface LookupSaleResponse {
  sale: Sale;
}

/** POST /pharmacy/shifts/open. */
export interface OpenShiftRequest {
  openingCashKobo: number;
}

export interface OpenShiftResponse {
  message: string;
  shift: { id: number; openedAt: string };
}

/** POST /pharmacy/shifts/close. */
export interface CloseShiftRequest {
  countedCashKobo: number;
}

export interface CloseShiftResponse {
  message: string;
  /** Kobo fields are strings because the server serialises BigInt as String. */
  shift: {
    id: number;
    closedAt: string;
    expectedCashKobo: string;
    countedCashKobo: string;
    differenceKobo: string;
  };
}

/** GET /pharmacy/shifts/current (P-09 follow-up). */
export interface CurrentShift {
  id: number;
  openedAt: string;
  /** String because the server serialises BigInt. */
  openingCashKobo: string;
}

export interface CurrentShiftResponse {
  shift: CurrentShift | null;
}