import { apiRequest } from '@/api/client';

import type {
  CloseShiftRequest,
  CloseShiftResponse,
  LookupSaleResponse,
  OpenShiftRequest,
  OpenShiftResponse,
  RecordSaleRequest,
  RecordSaleResponse,
  RefundSaleRequest,
  RefundSaleResponse,
  SalesExportQuery,
  SalesFilters,
  SalesQuery,
  SalesResponse,
  VoidSaleRequest,
  VoidSaleResponse,
  CurrentShiftResponse
} from './types';


export const salesKeys = {
  all: ['sales'] as const,
  lists: () => [...salesKeys.all, 'list'] as const,
  list: (filters: SalesFilters) => [...salesKeys.lists(), filters] as const,
};

export function fetchSales(query: SalesQuery, signal?: AbortSignal): Promise<SalesResponse> {
  return apiRequest<SalesResponse>('/api/pharmacy/sales', { query: { ...query }, signal });
}

export function recordSale(body: RecordSaleRequest, idempotencyKey: string): Promise<RecordSaleResponse> {
  return apiRequest<RecordSaleResponse>('/api/pharmacy/sales', { method: 'POST', body, idempotencyKey });
}

/** CSV text (Transaction ID,Date,Time,Items Count,Total Amount,Payment Method). */
export function exportSalesCsv(query: SalesExportQuery): Promise<string> {
  // T2: the server asks for the PIN (403 STEP_UP_REQUIRED); the scope lets client.ts collect it and retry.
  return apiRequest<string>('/api/pharmacy/sales/export', {
    query: { ...query },
    responseType: 'text',
    timeoutMs: 60_000,
    stepUpScope: 'sales.export',
  });
}

/** POST /pharmacy/sales/:id/void. pos.void; the server asks for a PIN (T2), collected via stepUpScope. */
export function voidSale(saleId: number, body: VoidSaleRequest): Promise<VoidSaleResponse> {
  return apiRequest<VoidSaleResponse>(`/api/pharmacy/sales/${saleId}/void`, {
    method: 'POST',
    body,
    stepUpScope: 'pos.void',
  });
}

/**
 * POST /pharmacy/sales/:id/refund. T1, pos.refund, with step-up — the caller
 * sets `stepUpScope: 'pos.refund'` and client.ts collects a PIN. Above
 * PharmacySetting.refundLimitKobo the server refuses with 403 APPROVAL_REQUIRED
 * and does not process the refund; the caller shows the amount and the limit.
 */
export function refundSale(saleId: number, body: RefundSaleRequest): Promise<RefundSaleResponse> {
  return apiRequest<RefundSaleResponse>(`/api/pharmacy/sales/${saleId}/refund`, {
    method: 'POST',
    body,
    stepUpScope: 'pos.refund',
  });
}

/** GET /pharmacy/sales/lookup?receipt=NNN. T0, sales.lookup. */
export function lookupSale(receiptNo: number, signal?: AbortSignal): Promise<LookupSaleResponse> {
  return apiRequest<LookupSaleResponse>('/api/pharmacy/sales/lookup', { query: { receipt: receiptNo }, signal });
}

/** POST /pharmacy/shifts/open. T0, pos.shift. Shadow mode — the route does not block sales. */
export function openShift(body: OpenShiftRequest): Promise<OpenShiftResponse> {
  return apiRequest<OpenShiftResponse>('/api/pharmacy/shifts/open', { method: 'POST', body });
}

/** POST /pharmacy/shifts/close. T0, pos.shift. */
export function closeShift(body: CloseShiftRequest): Promise<CloseShiftResponse> {
  return apiRequest<CloseShiftResponse>('/api/pharmacy/shifts/close', { method: 'POST', body });
}

/** GET /pharmacy/shifts/current. T0, pos.shift. Returns null shift when none is open. */
export function getCurrentShift(signal?: AbortSignal): Promise<CurrentShiftResponse> {
  return apiRequest<CurrentShiftResponse>('/api/pharmacy/shifts/current', { signal });
}