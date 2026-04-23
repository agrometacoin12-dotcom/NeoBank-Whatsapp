'use client';

import { useState, useEffect, useCallback } from 'react';
import Header from '@/components/Header';
import Pagination from '@/components/Pagination';
import { statusColor, formatDate, formatCurrency } from '@/lib/utils';

interface Account {
  accountNumber: string;
  balance: string;
  currency: string;
  status: string;
}

interface User {
  id: string;
  phone: string;
  name: string | null;
  status: string;
  createdAt: string;
  account: Account | null;
}

interface ApiResponse {
  success: boolean;
  data: User[];
  pagination: { total: number; page: number; limit: number; pages: number };
}

function getToken(): string {
  const match = document.cookie.match(/nb_token=([^;]+)/);
  return match?.[1] ?? '';
}

export default function UsersPage() {
  const [users, setUsers] = useState<User[]>([]);
  const [pagination, setPagination] = useState({ total: 0, page: 1, pages: 1 });
  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [actionId, setActionId] = useState<string | null>(null);
  const [creditModal, setCreditModal] = useState<User | null>(null);
  const [creditAmount, setCreditAmount] = useState('');
  const [creditNote, setCreditNote] = useState('');

  // Debounce search
  useEffect(() => {
    const t = setTimeout(() => setDebouncedSearch(search), 400);
    return () => clearTimeout(t);
  }, [search]);

  const load = useCallback(async (page: number, q: string) => {
    setLoading(true);
    try {
      const token = getToken();
      const apiUrl = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:3001';
      const res = await fetch(
        `${apiUrl}/api/admin/users?page=${page}&limit=20&search=${encodeURIComponent(q)}`,
        { headers: { Authorization: `Bearer ${token}` } },
      );
      const json = await res.json() as ApiResponse;
      if (json.success) {
        setUsers(json.data);
        setPagination(json.pagination);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load(1, debouncedSearch);
  }, [debouncedSearch, load]);

  async function toggleStatus(user: User) {
    const newStatus = user.status === 'ACTIVE' ? 'SUSPENDED' : 'ACTIVE';
    setActionId(user.id);
    try {
      const token = getToken();
      const apiUrl = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:3001';
      await fetch(`${apiUrl}/api/admin/users/${user.id}/status`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ status: newStatus }),
      });
      await load(pagination.page, debouncedSearch);
    } finally {
      setActionId(null);
    }
  }

  async function submitCredit() {
    if (!creditModal || !creditAmount) return;
    const amount = parseFloat(creditAmount);
    if (isNaN(amount) || amount <= 0) return;

    setActionId(creditModal.id);
    try {
      const token = getToken();
      const apiUrl = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:3001';
      await fetch(`${apiUrl}/api/admin/users/${creditModal.id}/credit`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ amount, description: creditNote || 'Admin credit' }),
      });
      setCreditModal(null);
      setCreditAmount('');
      setCreditNote('');
      await load(pagination.page, debouncedSearch);
    } finally {
      setActionId(null);
    }
  }

  return (
    <div>
      <Header
        title="Users"
        subtitle={`${pagination.total} registered users`}
        actions={
          <input
            type="text"
            placeholder="Search name or phone…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="input w-64"
          />
        }
      />

      <div className="card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-gray-50 text-left text-gray-500 text-xs uppercase tracking-wide">
                <th className="px-5 py-3">User</th>
                <th className="px-5 py-3">Phone</th>
                <th className="px-5 py-3">Account No.</th>
                <th className="px-5 py-3">Balance</th>
                <th className="px-5 py-3">Status</th>
                <th className="px-5 py-3">Joined</th>
                <th className="px-5 py-3">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-50">
              {loading ? (
                <tr>
                  <td colSpan={7} className="px-5 py-8 text-center text-gray-400">
                    Loading…
                  </td>
                </tr>
              ) : users.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-5 py-8 text-center text-gray-400">
                    No users found
                  </td>
                </tr>
              ) : (
                users.map((user) => (
                  <tr key={user.id} className="hover:bg-gray-50 transition-colors">
                    <td className="px-5 py-3 font-medium text-gray-900">
                      {user.name ?? <span className="text-gray-400 italic">Unnamed</span>}
                    </td>
                    <td className="px-5 py-3 font-mono text-xs text-gray-600">{user.phone}</td>
                    <td className="px-5 py-3 font-mono text-xs text-gray-600">
                      {user.account?.accountNumber ?? '—'}
                    </td>
                    <td className="px-5 py-3 font-semibold text-gray-800">
                      {user.account ? formatCurrency(user.account.balance) : '—'}
                    </td>
                    <td className="px-5 py-3">
                      <span className={`badge ${statusColor(user.status)}`}>{user.status}</span>
                    </td>
                    <td className="px-5 py-3 text-gray-400 text-xs">{formatDate(user.createdAt)}</td>
                    <td className="px-5 py-3">
                      <div className="flex items-center gap-2">
                        {user.account && (
                          <button
                            onClick={() => setCreditModal(user)}
                            className="text-xs text-brand-600 hover:underline"
                          >
                            Credit
                          </button>
                        )}
                        {user.status !== 'PENDING' && (
                          <button
                            onClick={() => toggleStatus(user)}
                            disabled={actionId === user.id}
                            className={`text-xs ${user.status === 'ACTIVE' ? 'text-red-500 hover:text-red-700' : 'text-green-600 hover:text-green-800'} disabled:opacity-40`}
                          >
                            {actionId === user.id
                              ? '…'
                              : user.status === 'ACTIVE'
                              ? 'Suspend'
                              : 'Activate'}
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
        <Pagination
          page={pagination.page}
          pages={pagination.pages}
          total={pagination.total}
          onPage={(p) => load(p, debouncedSearch)}
        />
      </div>

      {/* Credit Modal */}
      {creditModal && (
        <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl shadow-xl p-6 w-full max-w-md">
            <h3 className="text-lg font-semibold mb-1">Credit Account</h3>
            <p className="text-sm text-gray-500 mb-5">
              Crediting: <strong>{creditModal.name ?? creditModal.phone}</strong>
            </p>
            <div className="space-y-3">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Amount (₦)
                </label>
                <input
                  type="number"
                  min="1"
                  value={creditAmount}
                  onChange={(e) => setCreditAmount(e.target.value)}
                  className="input"
                  placeholder="e.g. 5000"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Description
                </label>
                <input
                  type="text"
                  value={creditNote}
                  onChange={(e) => setCreditNote(e.target.value)}
                  className="input"
                  placeholder="Admin credit"
                />
              </div>
            </div>
            <div className="flex gap-3 mt-6">
              <button
                onClick={() => setCreditModal(null)}
                className="btn-secondary flex-1"
              >
                Cancel
              </button>
              <button
                onClick={submitCredit}
                disabled={!creditAmount || actionId === creditModal.id}
                className="btn-primary flex-1"
              >
                {actionId === creditModal.id ? 'Processing…' : 'Credit'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
