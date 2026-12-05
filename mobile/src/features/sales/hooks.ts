import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';

import { dashboardKeys } from '@/features/dashboard/api';
import { inventoryKeys } from '@/features/inventory/api';
import { posKeys } from '@/features/pos/api';

import {
  closeShift,
  exportSalesCsv,
  fetchSales,
  lookupSale,
  openShift,
  refundSale,
  salesKeys,
  voidSale,
  getCurrentShift,
} from './api';

import type {
  CloseShiftRequest,
  OpenShiftRequest,
  RefundSaleRequest,
  SalesFilters,
  VoidSaleRequest,
} from './types';
import { toExportQuery, toSalesQuery } from './utils';

/** Same page size as the web (pagination.limit 20). */
export const SALES_PAGE_SIZE = 20;

export function useSales(filters: SalesFilters) {
  return useInfiniteQuery({
    queryKey: salesKeys.list(filters),
    queryFn: ({ pageParam, signal }) => fetchSales({ ...toSalesQuery(filters), page: pageParam, limit: SALES_PAGE_SIZE }, signal),
    initialPageParam: 1,
    getNextPageParam: (last) => (last.pagination.page < last.pagination.pages ? last.pagination.page + 1 : undefined),
  });
}

/** Downloads /sales/export with the Bearer header, saves it to the cache dir and opens the share sheet. */
export function useExportSales() {
  return useMutation({
    mutationFn: async (filters: SalesFilters) => {
      if (!(await Sharing.isAvailableAsync())) throw new Error('Sharing is not available on this device.');
      const csv = await exportSalesCsv(toExportQuery(filters));
      const file = new File(Paths.cache, `sales-report-${new Date().toISOString().split('T')[0]}.csv`);
      file.create({ overwrite: true });
      await file.write(csv);
      await Sharing.shareAsync(file.uri, { mimeType: 'text/csv', UTI: 'public.comma-separated-values-text', dialogTitle: 'Export sales' });
    },
  });
}

// --- P-09 sub-features: void, refund, lookup, shifts ---------------------

/**
 * Invalidation shared by every write that can change sales, stock or the
 * dashboard. Same four keys as useRecordSale (features/pos/hooks.ts).
 */
function useInvalidateSalesAndStock() {
  const queryClient = useQueryClient();
  return () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: posKeys.all }),
      queryClient.invalidateQueries({ queryKey: inventoryKeys.lists() }),
      queryClient.invalidateQueries({ queryKey: salesKeys.all }),
      queryClient.invalidateQueries({ queryKey: dashboardKeys.all }),
    ]);
}

export function useVoidSale() {
  const invalidate = useInvalidateSalesAndStock();
  return useMutation({
    mutationFn: ({ saleId, body }: { saleId: number; body: VoidSaleRequest }) => voidSale(saleId, body),
    onSettled: invalidate,
  });
}

export function useRefundSale() {
  const invalidate = useInvalidateSalesAndStock();
  return useMutation({
    mutationFn: ({ saleId, body }: { saleId: number; body: RefundSaleRequest }) => refundSale(saleId, body),
    onSettled: invalidate,
  });
}

/** Lookup by receipt. Disabled when receiptNo is null or ≤ 0. */
export function useSaleLookup(receiptNo: number | null) {
  return useQuery({
    queryKey: [...salesKeys.all, 'lookup', receiptNo],
    queryFn: ({ signal }) => lookupSale(receiptNo as number, signal),
    enabled: typeof receiptNo === 'number' && receiptNo > 0,
    meta: { persist: false },
  });
}

export function useOpenShift() {
  const invalidate = useInvalidateSalesAndStock();
  return useMutation({
    mutationFn: (body: OpenShiftRequest) => openShift(body),
    onSettled: invalidate,
  });
}

export function useCloseShift() {
  const invalidate = useInvalidateSalesAndStock();
  return useMutation({
    mutationFn: (body: CloseShiftRequest) => closeShift(body),
    onSettled: invalidate,
  });
}

/** The caller's open shift, or null. Refetches when a shift opens/closes. */
export function useCurrentShift() {
  return useQuery({
    queryKey: [...salesKeys.all, 'shift', 'current'],
    queryFn: ({ signal }) => getCurrentShift(signal),
    meta: { persist: false },
  });
}