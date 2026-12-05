import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { dashboardKeys } from '@/features/dashboard/api';
import { inventoryKeys } from '@/features/inventory/api';
import { recordSale, salesKeys } from '@/features/sales/api';
import type { RecordSaleRequest } from '@/features/sales/types';

import { posKeys, searchStockedMedications } from './api';

/** Web AutocompleteInput: searches from 2 characters. */
export const MIN_SEARCH_LENGTH = 2;

export function useStockedMedicationSearch(term: string) {
  return useQuery({
    queryKey: posKeys.search(term),
    queryFn: ({ signal }) => searchStockedMedications(term, signal),
    enabled: term.length >= MIN_SEARCH_LENGTH,
    staleTime: 0,
    meta: { persist: false },
  });
}

export function useRecordSale() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ idempotencyKey, ...body }: RecordSaleRequest & { idempotencyKey: string }) =>
      recordSale(body, idempotencyKey),
    // P-09: the sale is one transaction, so nothing is deducted when it fails.
    // We still refetch stock on settle so a successful sale shows the new count.
    onSettled: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: posKeys.all }),
        queryClient.invalidateQueries({ queryKey: inventoryKeys.lists() }),
        queryClient.invalidateQueries({ queryKey: salesKeys.all }),
        queryClient.invalidateQueries({ queryKey: dashboardKeys.all }),
      ]),
  });
}