import { apiRequest } from '@/api/client';

import type { CatalogQuery, CatalogResponse, DeleteInventoryResponse, InventoryFilters, UpsertInventoryRequest, UpsertInventoryResponse, AdjustStockRequest, ApproveAdjustmentRequest, ReceiveStockRequest, StockAdjustmentResponse } from './types';

export const inventoryKeys = {
  all: ['inventory'] as const,
  lists: () => [...inventoryKeys.all, 'list'] as const,
  list: (filters: InventoryFilters) => [...inventoryKeys.lists(), filters] as const,
  /** Catalog row handed from the list to the form screen (the web passes the row to the dialog). */
  item: (medicationId: number) => [...inventoryKeys.all, 'item', medicationId] as const,
};

export function fetchCatalog(query: CatalogQuery, signal?: AbortSignal): Promise<CatalogResponse> {
  return apiRequest<CatalogResponse>('/api/pharmacy/medications/catalog', { query: { ...query }, signal });
}

/** Upsert, exactly as the web's updateOrCreateInventoryItem. */
export function upsertInventoryItem(medicationId: number, body: UpsertInventoryRequest): Promise<UpsertInventoryResponse> {
  return apiRequest<UpsertInventoryResponse>(`/api/pharmacy/medications/${medicationId}`, { method: 'PATCH', body });
}

export function deleteInventoryItem(medicationId: number): Promise<DeleteInventoryResponse> {
  return apiRequest<DeleteInventoryResponse>(`/api/pharmacy/medications/${medicationId}`, { method: 'DELETE' });
}

/** P-10: positive delta with batch + expiry. */
export function receiveStock(medicationId: number, body: ReceiveStockRequest): Promise<StockAdjustmentResponse> {
  return apiRequest<StockAdjustmentResponse>(`/api/pharmacy/medications/${medicationId}/receive`, { method: 'POST', body });
}

/**
 * P-10: signed delta with reason code. Above PharmacySetting.adjustApprovalUnits
 * the server returns 403 APPROVAL_REQUIRED and creates a PENDING_APPROVAL row
 * without moving the stock. The caller must NOT show the new stock value.
 */
export function adjustStock(medicationId: number, body: AdjustStockRequest): Promise<StockAdjustmentResponse> {
  return apiRequest<StockAdjustmentResponse>(`/api/pharmacy/medications/${medicationId}/adjust`, { method: 'POST', body });
}

/**
 * P-10: manager confirms a PENDING_APPROVAL adjustment. T2 + step-up scoped
 * on 'inventory.adjust' so client.ts collects a PIN if the server asks.
 */
export function approveAdjustment(medicationId: number, body: ApproveAdjustmentRequest): Promise<StockAdjustmentResponse> {
  return apiRequest<StockAdjustmentResponse>(`/api/pharmacy/medications/${medicationId}/approve-adjustment`, {
    method: 'POST',
    body,
    stepUpScope: 'inventory.adjust',
  });
}