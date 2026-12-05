/**
 * Shapes from manzu-backend (P-11): routes/pharmacy-activity.js and
 * domains/pharmacy/activity/pharmacy-activity.service.js.
 *
 * The `summary` on each event is built server-side from ACTION_META, so
 * the mobile renders `item.summary` verbatim (with the category and
 * severity driving an icon). No client-side event-string templates.
 */

export type ActivityCategory =
  | 'money'
  | 'access'
  | 'team'
  | 'inventory'
  | 'orders'
  | 'settings'
  | 'security'
  | 'system'
  | 'other';

export type ActivitySeverity = 'info' | 'warning' | 'critical' | 'error' | string;

export interface ActivityEvent {
  /** BigInt id as a string. Cursor values are also strings. */
  id: string;
  occurredAt: string;
  action: string;
  category: ActivityCategory;
  severity: ActivitySeverity;
  outcome: string;
  actor: { id: string | null; role: string | null; label: string };
  /** Device id for the request that produced the event, or null. */
  device: string | null;
  entity: { type: string; id: string } | null;
  /** Human-readable one-liner built on the server. */
  summary: string;
  before: Record<string, unknown> | null;
  after: Record<string, unknown> | null;
}

export interface ActivityListResponse {
  items: ActivityEvent[];
  nextCursor: string | null;
}

export interface ActivityQuery {
  /** Opaque cursor from a previous response. */
  cursor?: string;
  /** Manager-only: filter by actor id. Ignored server-side for self.activity callers. */
  actor?: string;
  category?: ActivityCategory;
  severity?: ActivitySeverity;
  /** ISO date strings. */
  from?: string;
  to?: string;
  /** 1–50, server-capped. */
  limit?: number;
}

/** GET /pharmacy/activity/summary?actor=&date= */
export interface ActivitySummaryResponse {
  actorId: string;
  /** YYYY-MM-DD (server time). */
  date: string;
  sales: { count: number; totalKobo: number };
  voids: number;
  discountKobo: number;
  adjustments: number;
  lastActiveAt: string | null;
}

/** GET /pharmacy/activity/security/overview */
export interface PendingBankChange {
  id: number;
  status: string;
  last4: string;
  nameMatch: 'MATCH' | 'PARTIAL' | 'MISMATCH' | string;
  holdUntil: string;
  createdAt: string;
}

export interface SecurityOverviewResponse {
  oldPinHash: number;
  dormantUsers: number;
  staleDevices: number;
  pendingBankChanges: PendingBankChange[];
  openCriticalAlerts: number;
}

/** POST /pharmacy/activity/events/report. */
export interface ReportEventRequest {
  targetEventId: string;
  note?: string;
}

export interface ReportEventResponse {
  ok: true;
}