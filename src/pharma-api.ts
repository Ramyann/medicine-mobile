export type Role = 'admin' | 'supervisor' | 'medical_rep' | 'commercial_rep' | 'warehouse' | 'finance';
export type SignedInUser = { id: string; fullName: string; email: string; role: Role };
export type Pharmacy = { id: string; name: string; code: string; city: string };
export type InventoryItem = { warehouseId: string; batchId: string; productId: string; warehouse: string; productName: string; batchNumber: string; expiryDate: string; quantity: number; reservedQuantity: number };
export type Hcp = { id: string; fullName: string; specialty: string; classification: string; clinicName: string | null };
export type Visit = { id: string; healthcareProfessionalId: string; status: string; plannedAt: string };

function url(baseUrl: string, path: string) { return `${baseUrl.replace(/\/$/, '')}${path}`; }
async function body(response: Response) { const value = await response.json().catch(() => null) as { message?: string } | null; if (!response.ok) throw new Error(value?.message ?? `Request failed (${response.status}).`); return value; }

export async function login(baseUrl: string, email: string, password: string) {
  const response = await fetch(url(baseUrl, '/auth/login'), { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ email, password }) });
  return body(response) as Promise<{ accessToken: string; user: SignedInUser }>;
}

export async function request(baseUrl: string, token: string, path: string, method: 'GET' | 'POST' | 'PATCH' = 'GET', payload?: unknown) {
  const response = await fetch(url(baseUrl, path), { method, headers: { Authorization: `Bearer ${token}`, ...(payload === undefined ? {} : { 'content-type': 'application/json' }) }, body: payload === undefined ? undefined : JSON.stringify(payload) });
  return body(response);
}
