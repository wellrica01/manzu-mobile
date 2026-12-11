// manzu-b error bodies are inconsistent (docs/OPEN_QUESTIONS F6). Seen shapes:
//   { error: 'NO_TOKEN' | 'TOKEN_EXPIRED' | ..., message }            (middleware/auth.js)
//   { error: 'AUTH_RATE_LIMIT_EXCEEDED', message, retryAfter }        (config/rate-limits.js)
//   { message: 'Validation error', errors: ZodIssue[] }               (routes/auth.js)
//   { message, error: <same message> }                                (most route catch blocks)
//   { error: '<message>' } / { errors: [...] }                        (Joi validators)
export type ApiErrorCode =
  | 'NO_TOKEN'
  | 'INVALID_FORMAT'
  | 'TOKEN_EXPIRED'
  | 'INVALID_TOKEN'
  | 'FORBIDDEN'
  | 'AUTH_RATE_LIMIT_EXCEEDED'
  | 'NETWORK_ERROR'
  | 'TIMEOUT'
  | 'NOT_CONFIGURED'
  | 'FORBIDDEN_ENDPOINT'
  | 'HTTP_ERROR'
  // P-03 (Doc 2 §8.2 + What's Left Part 3.3)
  | 'FORBIDDEN_CAPABILITY'
  | 'STEP_UP_REQUIRED'
  | 'STEP_UP_INVALID'
  | 'APPROVAL_REQUIRED'
  | 'ACCOUNT_LOCKED'
  | 'ACCOUNT_SUSPENDED'
  | 'SESSION_REVOKED'
  | 'PHARMACY_SUSPENDED'
  | 'PHARMACY_CLOSED'
  | 'DEVICE_APPROVAL_REQUIRED'
  | 'DEVICE_DENIED'
  | 'PIN_CHANGE_REQUIRED'
  | 'WEAK_PIN'
  | 'INVALID_INVITE'
  | 'LAST_MANAGER'
  | 'TOTAL_MISMATCH'
  | 'INSUFFICIENT_STOCK'
  | 'IDEMPOTENCY_MISMATCH'
  | 'RATE_LIMITED'
  | 'BANK_LOCKED'
  | 'COOLING_OFF'
  | 'APP_UPDATE_REQUIRED'
  | 'OUTSIDE_OPERATING_HOURS'
  // P-16: this device has no active key (never enrolled, or revoked).
  | 'SIGNATURE_INVALID'
  // P-16: this phone holds a device key, so PIN-only sign-in is refused (SEC_LOGIN_SIGNATURE=enforce).
  | 'SIGNATURE_REQUIRED'
  | (string & {});

export class ApiError extends Error {
  readonly status: number;
  readonly code: ApiErrorCode;
  readonly details: unknown;
  readonly retryAfter?: string;
  /** Raw `error` string from `{ message: 'Server error', error: err.message }` bodies (not shown as-is). */
  readonly serverReason?: string;

  constructor(message: string, status: number, code: ApiErrorCode, details?: unknown, retryAfter?: string, serverReason?: string) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.details = details;
    this.retryAfter = retryAfter;
    this.serverReason = serverReason;
  }

  get isNetwork(): boolean {
    return this.code === 'NETWORK_ERROR' || this.code === 'TIMEOUT';
  }

  get isUnauthorized(): boolean {
    return this.status === 401;
  }

  get isForbidden(): boolean {
    return this.status === 403;
  }
}

const CODE_PATTERN = /^[A-Z][A-Z0-9_]+$/;

function defaultMessage(status: number, code?: ApiErrorCode, retryAfter?: string): string {
  switch (code) {
    case 'ACCOUNT_LOCKED':
      return retryAfter ? `Account locked. Try again in ${retryAfter}.` : 'Account locked. Try again later.';
    case 'RATE_LIMITED':
      return retryAfter ? `Too many requests. Try again in ${retryAfter}.` : 'Too many requests. Please try again later.';
    case 'STEP_UP_REQUIRED':
      return 'Please confirm your PIN to continue.';
    case 'STEP_UP_INVALID':
      return 'That confirmation was not accepted. Please try again.';
    case 'ACCOUNT_SUSPENDED':
      return 'Your account is suspended. Contact your manager.';
    case 'SESSION_REVOKED':
      return 'Your session has ended. Please sign in again.';
    case 'PHARMACY_SUSPENDED':
      return 'This pharmacy is suspended and is currently read-only.';
    case 'PHARMACY_CLOSED':
      return 'This pharmacy is closed.';
    case 'APP_UPDATE_REQUIRED':
      return 'Please update the app to continue.';
    case 'TOTAL_MISMATCH':
      return 'Prices changed. Please review the cart and confirm.';
    case 'INSUFFICIENT_STOCK':
      return 'One or more items are out of stock.';
    case 'IDEMPOTENCY_MISMATCH':
      return 'This request conflicts with an earlier one. Please start again.';
    case 'DEVICE_APPROVAL_REQUIRED':
      return 'Waiting for your manager to approve this device.';
    case 'DEVICE_DENIED':
      return 'This device was not approved.';
    case 'PIN_CHANGE_REQUIRED':
      return 'Please set a new PIN to continue.';
    case 'WEAK_PIN':
      return 'Please choose a stronger PIN.';
    case 'INVALID_INVITE':
      return 'This invite is invalid or has expired.';
    case 'LAST_MANAGER':
      return 'A pharmacy must keep at least one active manager.';
    case 'BANK_LOCKED':
      return 'Banking is locked. Please contact support.';
    case 'COOLING_OFF':
      return 'This change is in its cooling-off period.';
    case 'APPROVAL_REQUIRED':
      return 'This action needs manager approval.';
    case 'FORBIDDEN_CAPABILITY':
      return 'Your role cannot do this.';
    case 'OUTSIDE_OPERATING_HOURS':
      return 'This pharmacy is outside its operating hours.';
    case 'SIGNATURE_INVALID':
      return 'We don\u2019t recognise this phone\u2019s secure sign-in. Set up this phone again.';
    case 'SIGNATURE_REQUIRED':
      return 'This phone is set up for secure sign-in. Turn on \u201CSign in with this device\u201D and try again.';
    default:
      break;
  }
  if (status === 400) return 'Please check the details and try again.';
  if (status === 401) return 'Authentication failed. Please log in again.';
  if (status === 403) return "You don't have permission to do this.";
  if (status === 404) return 'Not found.';
  if (status === 409) return 'This conflicts with existing data.';
  if (status === 429) return 'Too many requests. Please try again later.';
  if (status >= 500) return 'Something went wrong on the server. Please try again.';
  return 'Request failed. Please try again.';
}

function firstIssueMessage(errors: unknown): string | undefined {
  if (!Array.isArray(errors) || errors.length === 0) return undefined;
  const first = errors[0] as unknown;
  if (typeof first === 'string') return first;
  if (first && typeof first === 'object' && 'message' in first && typeof first.message === 'string') {
    return first.message;
  }
  return undefined;
}

export function normalizeErrorBody(status: number, body: unknown): ApiError {
  if (!body || typeof body !== 'object') {
    return new ApiError(defaultMessage(status), status, 'HTTP_ERROR');
  }
  const b = body as Record<string, unknown>;
  const errorField = typeof b.error === 'string' ? b.error : undefined;
  const code = errorField && CODE_PATTERN.test(errorField) ? errorField : 'HTTP_ERROR';
  const rawMessage = typeof b.message === 'string' ? b.message : undefined;

  let message = rawMessage;
  if (rawMessage === 'Validation error') message = firstIssueMessage(b.errors) ?? rawMessage;
  if (!message && errorField && code === 'HTTP_ERROR') message = errorField;
  if (!message) message = firstIssueMessage(b.errors);
  const retryAfter = typeof b.retryAfter === 'string' ? b.retryAfter : undefined;
  if (!message || (status >= 500 && /prisma|invalid `|stack|at \w+ \(/i.test(message))) {
    message = defaultMessage(status, code, retryAfter);
  }

  const serverReason = errorField && code === 'HTTP_ERROR' && errorField !== message ? errorField : undefined;
  return new ApiError(message, status, code, b.errors ?? b.details, retryAfter, serverReason);
}

export function toApiError(err: unknown): ApiError {
  if (err instanceof ApiError) return err;
  if (err instanceof Error) return new ApiError(err.message, 0, 'HTTP_ERROR');
  return new ApiError('Something went wrong. Please try again.', 0, 'HTTP_ERROR');
}

export function errorMessage(err: unknown): string {
  return toApiError(err).message;
}

const TERMINAL_SESSION_CODES = new Set<string>(['ACCOUNT_SUSPENDED', 'SESSION_REVOKED']);
export function isTerminalSessionCode(err: ApiError): boolean {
  return TERMINAL_SESSION_CODES.has(err.code);
}
