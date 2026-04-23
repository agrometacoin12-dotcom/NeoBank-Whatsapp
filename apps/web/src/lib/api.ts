const API_URL = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:3001';

export interface ApiError {
  success: false;
  error: string;
}

export interface Pagination {
  total: number;
  page: number;
  limit: number;
  pages: number;
}

async function request<T>(
  path: string,
  options: RequestInit = {},
  token?: string,
): Promise<T> {
  const headers: HeadersInit = {
    'Content-Type': 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...options.headers,
  };

  const res = await fetch(`${API_URL}/api${path}`, {
    ...options,
    headers,
    cache: 'no-store',
  });

  const data = await res.json() as T;
  if (!res.ok) {
    const err = data as ApiError;
    throw new Error(err.error ?? 'Request failed');
  }
  return data;
}

export const api = {
  auth: {
    login: (email: string, password: string) =>
      request<{ success: true; data: { token: string; name: string; email: string } }>(
        '/auth/login',
        { method: 'POST', body: JSON.stringify({ email, password }) },
      ),
    profile: (token: string) =>
      request<{ success: true; data: Record<string, unknown> }>('/auth/profile', {}, token),
  },

  admin: {
    stats: (token: string) =>
      request<{ success: true; data: Record<string, unknown> }>('/admin/stats', {}, token),

    users: (token: string, page = 1, search = '') =>
      request<{ success: true; data: UserRow[]; pagination: Pagination }>(
        `/admin/users?page=${page}&limit=20&search=${encodeURIComponent(search)}`,
        {},
        token,
      ),

    updateStatus: (token: string, id: string, status: string) =>
      request(`/admin/users/${id}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      }, token),

    credit: (token: string, id: string, amount: number, description?: string) =>
      request(`/admin/users/${id}/credit`, {
        method: 'POST',
        body: JSON.stringify({ amount, description }),
      }, token),

    transactions: (token: string, page = 1, filters: Record<string, string> = {}) => {
      const params = new URLSearchParams({ page: String(page), limit: '20', ...filters });
      return request<{ success: true; data: TransactionRow[]; pagination: Pagination }>(
        `/admin/transactions?${params}`,
        {},
        token,
      );
    },
  },
};

export interface UserRow {
  id: string;
  phone: string;
  name: string | null;
  status: string;
  createdAt: string;
  account: {
    accountNumber: string;
    balance: string;
    currency: string;
    status: string;
  } | null;
}

export interface TransactionRow {
  id: string;
  reference: string;
  type: string;
  status: string;
  amount: string;
  fee: string;
  description: string | null;
  createdAt: string;
  sender: { id: string; name: string | null; phone: string } | null;
  receiver: { id: string; name: string | null; phone: string } | null;
}
