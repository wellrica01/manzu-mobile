/**
 * Shapes from manzu-backend (P-13c): routes/devices.js.
 *
 * A "device" is a UserDevice row. The client-generated deviceId (in
 * SecureStore) is what the server uses to match the row; it is NEVER
 * returned to the client — the row `id` is a stable handle for
 * revocation and approval, and the raw deviceId stays server-side.
 */
export interface Device {
  id: number;
  /** Human-friendly label (e.g. "Samsung Galaxy A54"). Null on old rows. */
  label: string | null;
  platform: string | null;
  firstSeenAt: string;
  lastSeenAt: string;
  /** true once approved; false while pending (first device is implicitly trusted). */
  trusted: boolean;
  approvedAt: string | null;
  revokedAt: string | null;
  /** Set for the device the current request is on. Server-provided. */
  current?: boolean;
  /** True when a device public key is registered for this row (own-devices list only). */
  hasKey?: boolean;
}

/**
 * Team view: same row plus the owning user's identity so a manager can
 * see whose device they are approving.
 */
export interface TeamDevice extends Device {
  user: { id: number; name: string; email: string; role: string };
}

export interface DevicesListResponse {
  devices: Device[];
}

export interface TeamDevicesListResponse {
  devices: TeamDevice[];
}

export interface DeviceMutationResponse {
  message: string;
  device: Device;
}