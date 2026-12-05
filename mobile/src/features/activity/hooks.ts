import { useInfiniteQuery, useMutation, useQuery } from '@tanstack/react-query';

import { activityKeys, getActivitySummary, getSecurityOverview, listActivity, reportActivityEvent } from './api';
import type { ActivityQuery, ReportEventRequest } from './types';

/** The feed. Cursor-paginated. */
export function useActivity(query: ActivityQuery) {
  return useInfiniteQuery({
    queryKey: activityKeys.list(query),
    queryFn: ({ pageParam, signal }) => listActivity({ ...query, cursor: pageParam }, signal),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (last) => last.nextCursor ?? undefined,
    meta: { persist: false },
  });
}

/** Per-staff drill-down. Manager only (activity.view). */
export function useActivitySummary(actorId: string | null, date: string) {
  return useQuery({
    queryKey: activityKeys.summary(actorId ?? '', date),
    queryFn: ({ signal }) => getActivitySummary(actorId as string, date, signal),
    enabled: !!actorId,
    meta: { persist: false },
  });
}

/** Manager-only security overview. */
export function useSecurityOverview() {
  return useQuery({ queryKey: activityKeys.security(), queryFn: ({ signal }) => getSecurityOverview(signal), meta: { persist: false } });
}

/** Report an event to the manager. self.report. */
export function useReportActivityEvent() {
  return useMutation({ mutationFn: (body: ReportEventRequest) => reportActivityEvent(body) });
}