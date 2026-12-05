// Mirrors the backend contract (manzu-b src/middleware/request-id.js):
//   X-Device-Id   must match /^[A-Za-z0-9_-]{1,64}$/, otherwise the server ignores it.
//   X-App-Version must match /^[0-9A-Za-z._-]{1,32}$/ and is compared on its first three numeric segments.
export const DEVICE_ID_PATTERN = /^[A-Za-z0-9_-]{1,64}$/;
export const APP_VERSION_PATTERN = /^[0-9A-Za-z._-]{1,32}$/;

export function isValidDeviceId(value: unknown): value is string {
  return typeof value === 'string' && DEVICE_ID_PATTERN.test(value);
}

/** Returns the version if the server will accept it, otherwise null (the header is then omitted). */
export function normalizeAppVersion(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const v = value.trim();
  return APP_VERSION_PATTERN.test(v) ? v : null;
}