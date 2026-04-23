'use client';

import { useState, useEffect, useCallback } from 'react';
import Header from '@/components/Header';
import Pagination from '@/components/Pagination';
import { statusColor, formatDate, txTypeIcon } from '@/lib/utils';

interface Party {
  id: string;
  name: string | null;
  phone: string;
}

interface Transaction {
  id: string;
  reference: string;
  type: string;
  status: string;
  amount: string;
  fee: string;
  description: string | null;
  createdAt: string;
  sender: Party | null;
  receiver: Party | null;
}

interface ApiResponse {
  success: boolean;
  data: Transaction[];
  pagination: { total: number; page: number; limit: number; pages: number };
}

const TX_TYPES = ['ALL', 'TRANSFER', 'DEPOSIT', 'WITHDRAWAL', 'FEE', 'REVERSAL'];
const TX_STATUSES = ['ALL', 'COMPLETED', 'PENDING', 'FAILED', 'REVERSED'];

function getToken(): string {
  const match = document.cookie.match(/nb_token=([^;]+)/);
  return match?.[1] ?? '';
}

export default function TransactionsPage() {
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [pagination, setPagination] = useState({ total: 0, page: 1, pages: 1 });
  const [typeFilter, setTypeFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [loading, setLoading] = useState(true);

  const load = useCallback(async (page: number, type: string, status: string) => {
    setLoading(true);
    try {
      const token = getToken();
      const apiUrl = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:3001';
      const params = new URLSearchParams({ page: String(page), limit: '20' });
      if (type !== 'ALL') params.set('type', type);
      if (status !== 'ALL') params.set('status', status);

      const res = await fetch(`${apiUrl}/api/admin/transactions?${params}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const json = await res.json() as ApiResponse;
      if (json.success) {
        setTransactions(json.data);
        setPagination(json.pagination);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load(1, typeFilter, statusFilter);
  }, [typeFilter, statusFilter, load]);

  const TYPE_COLORS: Record<string, string> = {
    TRANSFER: 'text-indigo-600',
    DEPOSIT: 'text-green-600',
    WITHDRAWAL: 'text-orange-500',
    FEE: 'text-gray-500',
    REVERSAL: 'text-red-500',
  };

  return (
    <div>
      <Header
        title="Transactions"
        subtitle={`${pagination.total} total transactions`}
        actions={
          <div className="flex items-center gap-2">
            <select
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value)}
              className="input py-1.5 w-36"
            >
              {TX_TYPES.map((t) => (
                <option key={t} value={t}>
                  {t === 'ALL' ? 'All Types' : t}
                </option>
              ))}
            </select>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="input py-1.5 w-40"
            >
              {TX_STATUSES.map((s) => (
                <option key={s} value={s}>
                  {s === 'ALL' ? 'All Statuses' : s}
                </option>
              ))}
            </select>
          </div>
        }
      />

      <div className="card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-gray-50 text-left text-gray-500 text-xs uppercase tracking-wide">
                <th className="px-5 py-3">Reference</th>
                <th className="px-5 py-3">Type</th>
                <th className="px-5 py-3">From</th>
                <th className="px-5 py-3">To</th>
                <th className="px-5 py-3">Amount</th>
                <th className="px-5 py-3">Fee</th>
                <th className="px-5 py-3">Status</th>
                <th className="px-5 py-3">Date</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-50">
              {loading ? (
                <tr>
                  <td colSpan={8} className="px-5 py-8 text-center text-gray-400">
                    Loading…
                  </td>
                </tr>
              ) : transactions.length === 0 ? (
                <tr>
                  <td colSpan={8} className="px-5 py-8 text-center text-gray-400">
                    No transactions found
                  </td>
                </tr>
              ) : (
                transactions.map((tx) => (
                  <tr key={tx.id} className="hover:bg-gray-50 transition-colors">
                    <td className="px-5 py-3 font-mono text-xs text-gray-500">{tx.reference}</td>
                    <td className="px-5 py-3">
                      <span className={`font-medium ${TYPE_COLORS[tx.type] ?? 'text-gray-600'}`}>
                        {txTypeIcon(tx.type)} {tx.type}
                      </span>
                    </td>
                    <td className="px-5 py-3 text-gray-700 max-w-[120px] truncate">
                      {tx.sender ? (tx.sender.name ?? tx.sender.phone) : '—'}
                    </td>
                    <td className="px-5 py-3 text-gray-700 max-w-[120px] truncate">
                      {tx.receiver ? (tx.receiver.name ?? tx.receiver.phone) : '—'}
                    </td>
                    <td className="px-5 py-3 font-semibold text-gray-900">₦{tx.amount}</td>
                    <td className="px-5 py-3 text-gray-400">₦{tx.fee}</td>
                    <td className="px-5 py-3">
                      <span className={`badge ${statusColor(tx.status)}`}>{tx.status}</span>
                    </td>
                    <td className="px-5 py-3 text-gray-400 text-xs whitespace-nowrap">
                      {formatDate(tx.createdAt)}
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
          onPage={(p) => load(p, typeFilter, statusFilter)}
        />
      </div>
    </div>
  );
}
