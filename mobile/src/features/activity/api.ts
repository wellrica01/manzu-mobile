import { apiRequest } from '@/api/client';

import type {
  ActivityListResponse,
  ActivityQuery,
  ActivitySummaryResponse,
  ReportEventRequest,
  ReportEventResponse,
  SecurityOverviewResponse,
} from './types';

export const activityKeys = {
  all: ['activity'] as const,
  list: (query: ActivityQuery) => [...activityKeys.all, 'list', query] as const,
  summary: (actorId: string, date: string) => [...activityKeys.all, 'summary', actorId, date] as const,
  security: () => [...activityKeys.all, 'security'] as const,
};

/** GET /api/pharmacy/activity. activity.view OR self.activity. */
export function listActivity(query: ActivityQuery, signal?: AbortSignal): Promise<ActivityListResponse> {
  return apiRequest<ActivityListResponse>('/api/pharmacy/activity', { query: { ...query }, signal });
}

/** GET /api/pharmacy/activity/summary. activity.view only. */
export function getActivitySummary(actorId: string, date: string, signal?: AbortSignal): Promise<ActivitySummaryResponse> {
  return apiRequest<ActivitySummaryResponse>('/api/pharmacy/activity/summary', {
    query: { actor: actorId, date },
    signal,
  });
}

/** GET /api/pharmacy/activity/security/overview. activity.view only. */
export function getSecurityOverview(signal?: AbortSignal): Promise<SecurityOverviewResponse> {
  return apiRequest<SecurityOverviewResponse>('/api/pharmacy/activity/security/overview', { signal });
}

/** POST /api/pharmacy/activity/events/report. self.report. */
export function reportActivityEvent(body: ReportEventRequest): Promise<ReportEventResponse> {
  return apiRequest<ReportEventResponse>('/api/pharmacy/activity/events/report', { method: 'POST', body });
}