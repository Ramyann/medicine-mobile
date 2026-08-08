export type Role = 'super_admin' | 'admin' | 'supervisor' | 'medical_rep' | 'commercial_rep' | 'warehouse' | 'finance';
export type SignedInUser = { id: string; fullName: string; email: string; role: Role };
export type Pharmacy = { id: string; name: string; code: string; city: string };
export type InventoryItem = { warehouseId: string; batchId: string; productId: string; warehouse: string; city?: string; sku?: string; productName: string; batchNumber: string; expiryDate: string; quantity: number; reservedQuantity: number };
/** Catalogue entry. GET /products is open to every authenticated role. */
export type Product = { id: string; sku: string; brandName: string; genericName: string; strength: string; dosageForm: string; isActive?: boolean };
export type Hcp = { id: string; fullName: string; specialty: string; classification: string; clinicName: string | null };
export type Visit = { id: string; healthcareProfessionalId: string; status: string; plannedAt: string };

/** Carries the HTTP status so the sync loop can tell "retry later" from "never". */
export class ApiError extends Error {
  constructor(
    public readonly status: number,
    message: string,
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

/**
 * A request the server actively refused. Retrying it unchanged will fail again
 * forever, so the offline queue must park it instead of blocking on it.
 * 408 and 429 are excluded: those explicitly mean "try again".
 */
export function isPermanentFailure(error: unknown) {
  return (
    error instanceof ApiError &&
    error.status >= 400 &&
    error.status < 500 &&
    error.status !== 408 &&
    error.status !== 429
  );
}

function url(baseUrl: string, path: string) { return `${baseUrl.replace(/\/$/, '')}${path}`; }

async function body(response: Response) {
  const value = await response.json().catch(() => null) as { message?: string | string[] } | null;
  if (!response.ok) {
    const message = Array.isArray(value?.message) ? value.message[0] : value?.message;
    throw new ApiError(response.status, message ?? `Request failed (${response.status}).`);
  }
  return value;
}

export async function login(baseUrl: string, email: string, password: string) {
  const response = await fetch(url(baseUrl, '/auth/login'), { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ email, password }) });
  return body(response) as Promise<{ accessToken: string; user: SignedInUser }>;
}

export async function request(baseUrl: string, token: string, path: string, method: 'GET' | 'POST' | 'PATCH' = 'GET', payload?: unknown) {
  const response = await fetch(url(baseUrl, path), { method, headers: { Authorization: `Bearer ${token}`, ...(payload === undefined ? {} : { 'content-type': 'application/json' }) }, body: payload === undefined ? undefined : JSON.stringify(payload) });
  return body(response);
}
