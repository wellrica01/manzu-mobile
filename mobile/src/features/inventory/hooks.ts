import { useInfiniteQuery, useMutation, useQueryClient } from '@tanstack/react-query';

import { dashboardKeys } from '@/features/dashboard/api';

import { deleteInventoryItem, fetchCatalog, inventoryKeys, upsertInventoryItem, receiveStock, adjustStock, approveAdjustment } from './api';
import { STOCK_FILTER_STATUS } from './constants';
import type { InventoryFilters, UpsertInventoryRequest, AdjustStockRequest, ApproveAdjustmentRequest, ReceiveStockRequest } from './types';

export const INVENTORY_PAGE_SIZE = 20;

export function useInventory(filters: InventoryFilters) {
  return useInfiniteQuery({
    queryKey: inventoryKeys.list(filters),
    queryFn: ({ pageParam, signal }) =>
      fetchCatalog(
        {
          page: pageParam,
          limit: INVENTORY_PAGE_SIZE,
          search: filters.search.trim() || undefined,
          status: STOCK_FILTER_STATUS[filters.stock] ?? 'stocked',
          prescriptionRequired: filters.prescription || undefined,
        },
        signal,
      ),
    initialPageParam: 1,
    getNextPageParam: (last) => (last.pagination.page < last.pagination.pages ? last.pagination.page + 1 : undefined),
  });
}

function useInvalidateInventory() {
  const queryClient = useQueryClient();
  return () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: inventoryKeys.lists() }),
      queryClient.invalidateQueries({ queryKey: dashboardKeys.all }),
    ]);
}

export function useUpsertInventoryItem() {
  const invalidate = useInvalidateInventory();
  return useMutation({
    mutationFn: ({ medicationId, body }: { medicationId: number; body: UpsertInventoryRequest }) => upsertInventoryItem(medicationId, body),
    onSettled: invalidate,
  });
}

export function useDeleteInventoryItem() {
  const invalidate = useInvalidateInventory();
  return useMutation({
    mutationFn: (medicationId: number) => deleteInventoryItem(medicationId),
    onSettled: invalidate,
  });
}

/**
 * P-10: receive stock with a batch + expiry. The response's
 * `adjustment.stockAfter` is the new level; the list invalidation is enough
 * for the UI, no optimistic update (the server decided the final number).
 */
export function useReceiveStock() {
  const invalidate = useInvalidateInventory();
  return useMutation({
    mutationFn: ({ medicationId, body }: { medicationId: number; body: ReceiveStockRequest }) => receiveStock(medicationId, body),
    onSettled: invalidate,
  });
}

/**
 * P-10: adjust stock with a reason code. Above the approval threshold the
 * server answers 403 APPROVAL_REQUIRED with `details.adjustmentId` and does
 * not move the stock — the screen must show "sent for approval", not the
 * new total.
 */
export function useAdjustStock() {
  const invalidate = useInvalidateInventory();
  return useMutation({
    mutationFn: ({ medicationId, body }: { medicationId: number; body: AdjustStockRequest }) => adjustStock(medicationId, body),
    onSettled: invalidate,
  });
}

/** P-10: manager approves a PENDING_APPROVAL adjustment. T2 + step-up. */
export function useApproveAdjustment() {
  const invalidate = useInvalidateInventory();
  return useMutation({
    mutationFn: ({ medicationId, body }: { medicationId: number; body: ApproveAdjustmentRequest }) => approveAdjustment(medicationId, body),
    onSettled: invalidate,
  });
}