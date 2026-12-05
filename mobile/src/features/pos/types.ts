/** pos/new-sale/page.jsx cart line (newItem in handleAddToCart). */
export interface CartItem {
  medicationId: number;
  name: string;
  form: string;
  packSize: string;
  price: number;
  quantity: number;
  /** Stock when the item was (last) added; quantity is capped at this. */
  availableStock: number;
}

/**
 * One line on the receipt sheet. Built from the cart, not from the server response,
 * because the server's Sale.items may not carry price/name on pre-P-09 rows.
 */
export interface CompletedSaleItem {
  medicationId: number;
  name: string;
  price: number;
  quantity: number;
}

/** What the receipt sheet shows after POST /sales succeeds. */
export interface CompletedSale {
  id: number;
  /** P-09: gapless per-pharmacy number. Present when the backend has P-09. */
  receiptNo?: number;
  items: CompletedSaleItem[];
  total: number;
  paymentMethod: string;
  createdAt: string;
}