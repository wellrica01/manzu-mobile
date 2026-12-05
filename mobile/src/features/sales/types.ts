// Shapes from manzu-b (med-version): routes/pharmacy.js POST/GET /sales and GET /sales/export,
// domains/pharmacy/sales/*, prisma `Sale { id, pharmacyId, items Json, total Float, paymentMethod String, createdAt }`.
// P-09 added receiptNo, totalKobo and status; the client sends no price/name on a sale
// (the server prices it from inventory and echoes back the receipt).

export type SalePaymentMethod = 'CASH' | 'CARD';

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
  /** Plain String column; the web only ever sends CASH or CARD. */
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
  totalRevenue: number;
  cashSales: number;
  cardSales: number;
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