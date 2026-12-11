import { API_BASE_URL, FORBIDDEN_PATHS, REQUEST_TIMEOUT_MS } from './config';
import { getAppVersion, getDeviceId } from './device';
import { ApiError, isTerminalSessionCode, normalizeErrorBody } from './errors';

type Method = 'GET' | 'POST' | 'PATCH' | 'PUT' | 'DELETE';
type QueryValue = string | number | boolean | null | undefined;

export interface RequestOptions {
  method?: Method;
  body?: unknown;
  formData?: FormData;
  query?: Record<string, QueryValue>;
  /** Attach the Bearer token. Default true. */
  auth?: boolean;
  signal?: AbortSignal;
  timeoutMs?: number;
  responseType?: 'json' | 'text';
  /**
   * Scope to request when the server answers 403 STEP_UP_REQUIRED.
   * Declared by the caller because the middleware's 403 body does not carry it
   * (manzu-backend/src/core/authz/require-stepup.js:143). Only the routes that
   * call requireStepUp(scope) need this; today that is manager.transfer.
   */
  stepUpScope?: string;
  /** Set internally on the retry after a successful step-up. Do not set by hand. */
  stepUpToken?: string;
  /**
   * Sent as Idempotency-Key. Retries of the same operation reuse it; a different
   * payload under the same key is refused with IDEMPOTENCY_MISMATCH.
   */
  idempotencyKey?: string;
}

interface ClientHooks {
  getToken: () => string | null;
  /** Attempt refresh. Resolves true if a new access token is now available. */
  onUnauthorized: () => Promise<boolean>;
  /**
   * Ask the host to collect the caller's PIN for this scope.
   * Resolves the PIN, or null if the user cancelled.
   * The host shows the reconfirm sheet; the client never renders UI itself.
   */
  onStepUpRequired?: (scope: string) => Promise<string | null>;
  /**
   * Exchange a PIN for a step-up token and persist it in the host's store.
   * Resolves the token to send in x-step-up, or null when the exchange failed
   * in a way the caller should see (APPROVAL_REQUIRED, ACCOUNT_LOCKED, ...).
   */
  performStepUp?: (scope: string, pin: string) => Promise<string | null>;
  /**
   * Fired when the server answers 403 DEVICE_APPROVAL_REQUIRED. The device
   * is known but not trusted yet. The host shows a "waiting for approval"
   * screen and polls /auth/me; every request from a pending device gets this
   * code until a manager approves it (middleware/auth.js:358). Informational:
   * the request still fails and the caller must not retry in a loop.
   */
  onDeviceApprovalRequired?: () => void;
  /**
   * Fired when the server answers 403 DEVICE_DENIED. A manager (or the user,
   * on another device) has revoked this device; the host signs out at once.
   */
  onDeviceDenied?: () => void;

  /** Fired on 401 ACCOUNT_SUSPENDED / SESSION_REVOKED: the host signs out at once. */
  onSessionTerminated?: () => void;
}

let hooks: ClientHooks = { getToken: () => null, onUnauthorized: async () => false };

export function configureApiClient(next: ClientHooks): void {
  hooks = next;
}

export function buildUrl(path: string, query?: Record<string, QueryValue>): string {
  const params = Object.entries(query ?? {})
    .filter(([, v]) => v !== undefined && v !== null && v !== '')
    .map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(String(v))}`)
    .join('&');
  return `${API_BASE_URL}${path}${params ? `?${params}` : ''}`;
}

export function assertAllowedPath(path: string): void {
  if (FORBIDDEN_PATHS.some((re) => re.test(path))) {
    throw new ApiError('This action is not available in the mobile app.', 0, 'FORBIDDEN_ENDPOINT');
  }
}

interface InternalRequestResult<T> {
  ok: true;
  value: T;
}
interface InternalRequestFailure {
  ok: false;
  error: ApiError;
  status: number;
}

async function doFetch<T>(path: string, options: RequestOptions): Promise<InternalRequestResult<T> | InternalRequestFailure> {
  const { method = 'GET', body, formData, query, auth = true, signal, timeoutMs = REQUEST_TIMEOUT_MS } = options;
  const headers: Record<string, string> = { Accept: options.responseType === 'text' ? 'text/csv, text/plain, */*' : 'application/json' };
  if (body !== undefined && !formData) headers['Content-Type'] = 'application/json';

  const token = auth ? hooks.getToken() : null;
  if (auth && token) headers.Authorization = `Bearer ${token}`;
  const appVersion = getAppVersion();
  if (appVersion) headers['X-App-Version'] = appVersion;
  const deviceId = await getDeviceId();
  if (deviceId) headers['X-Device-Id'] = deviceId;
  if (options.stepUpToken) headers['x-step-up'] = options.stepUpToken;
  if (options.idempotencyKey) headers['Idempotency-Key'] = options.idempotencyKey;

  const controller = new AbortController();
  let timedOut = false;
  const timer = setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, timeoutMs);
  const onAbort = () => controller.abort();
  signal?.addEventListener('abort', onAbort);

  let response: Response;
  try {
    response = await fetch(buildUrl(path, query), {
      method,
      headers,
      body: formData ?? (body !== undefined ? JSON.stringify(body) : undefined),
      signal: controller.signal,
    });
  } catch (err) {
    if (timedOut) return { ok: false, error: new ApiError('The request timed out. Check your connection and try again.', 0, 'TIMEOUT'), status: 0 };
    if (signal?.aborted) throw err;
    // The caller only sees "can't reach the server"; keep the real reason visible while developing.
    if (typeof __DEV__ !== 'undefined' && __DEV__) console.warn(`[api] ${method} ${path} failed before a response:`, err);
    return { ok: false, error: new ApiError("Can't reach the server. Check your connection and try again.", 0, 'NETWORK_ERROR'), status: 0 };
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener('abort', onAbort);
  }

  const text = await response.text();
  let parsed: unknown = undefined;
  // A text download (CSV export) is not JSON on success, but an ERROR body always is. Parse it
  // regardless, otherwise STEP_UP_REQUIRED (and every other error code) is lost and the PIN
  // prompt never opens.
  if (text && (options.responseType !== 'text' || !response.ok)) {
    try {
      parsed = JSON.parse(text);
    } catch {
      parsed = undefined;
    }
  }

  if (!response.ok) {
    return { ok: false, error: normalizeErrorBody(response.status, parsed), status: response.status };
  }

  return { ok: true, value: (options.responseType === 'text' ? text : parsed) as T };
}

async function tryStepUp(scope: string, options: RequestOptions): Promise<{ ok: true; options: RequestOptions } | { ok: false }> {
  if (!hooks.onStepUpRequired || !hooks.performStepUp) return { ok: false };
  const pin = await hooks.onStepUpRequired(scope);
  if (!pin) return { ok: false };
  const token = await hooks.performStepUp(scope, pin);
  if (!token) return { ok: false };
  return { ok: true, options: { ...options, stepUpToken: token } };
}

export async function apiRequest<T>(path: string, options: RequestOptions = {}): Promise<T> {
  assertAllowedPath(path);
  if (!API_BASE_URL) {
    throw new ApiError('API URL is not configured (EXPO_PUBLIC_API_URL).', 0, 'NOT_CONFIGURED');
  }

  const auth = options.auth !== false;
  let result = await doFetch<T>(path, options);

  // On 401 with a Bearer token, try to refresh once, then retry the request once.
  // Terminal session codes (ACCOUNT_SUSPENDED, SESSION_REVOKED) must not be retried:
  // the caller signs out immediately. See Doc 2 Part 3.1 item 3.
  if (!result.ok && auth && result.status === 401) {
    if (!isTerminalSessionCode(result.error)) {
      const refreshed = await hooks.onUnauthorized();
      if (refreshed) {
        result = await doFetch<T>(path, options);
      }
    }
  }

  // 403 STEP_UP_REQUIRED / STEP_UP_INVALID on a route whose caller declared a
  // stepUpScope: collect the PIN, exchange it for a step-up token, retry once.
  // STEP_UP_INVALID after the retry reopens the sheet exactly once (the token
  // was rejected: expired, wrong scope, session changed, or a T3 replay).
  // APPROVAL_REQUIRED (T3 not yet issuable) and ACCOUNT_LOCKED surface to the
  // caller from performStepUp and are never retried here.
  if (
    !result.ok &&
    auth &&
    result.status === 403 &&
    options.stepUpScope &&
    (result.error.code === 'STEP_UP_REQUIRED' || result.error.code === 'STEP_UP_INVALID')
  ) {
    const first = await tryStepUp(options.stepUpScope, options);
    if (first.ok) {
      result = await doFetch<T>(path, first.options);
      if (!result.ok && result.error.code === 'STEP_UP_INVALID') {
        const second = await tryStepUp(options.stepUpScope, first.options);
        if (second.ok) {
          result = await doFetch<T>(path, second.options);
        }
      }
    }
  }

  if (!result.ok && auth && result.status === 401 && isTerminalSessionCode(result.error)) {
    hooks.onSessionTerminated?.();
  }

  // 403 device blockers. Fired for every request from a pending or denied
  // device, so a retry loop inside apiRequest would be wrong: the host owns
  // the waiting UI (pending) or the sign-out (denied).
  if (!result.ok && auth && result.status === 403) {
    if (result.error.code === 'DEVICE_APPROVAL_REQUIRED') {
      hooks.onDeviceApprovalRequired?.();
    } else if (result.error.code === 'DEVICE_DENIED') {
      hooks.onDeviceDenied?.();
    }
  }

  if (!result.ok) throw result.error;
  return result.value;
}
