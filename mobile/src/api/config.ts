export const API_BASE_URL = (process.env.EXPO_PUBLIC_API_URL ?? '').replace(/\/+$/, '');

export const REQUEST_TIMEOUT_MS = 20_000;

// Never call these (PLAN.md §4): POST /api/pharmacy/change-password corrupts PINs;
// /api/auth/verify has no backend route; GET /api/pharmacy/sales/:saleId (bare
// numeric id) has no backend route — the P-09 sub-routes (void, refund, lookup,
// export) do, so they must not match.
export const FORBIDDEN_PATHS: RegExp[] = [
  /^\/api\/pharmacy\/change-password\b/,
  /^\/api\/auth\/verify\b/,
  /^\/api\/pharmacy\/sales\/\d+$/,
];