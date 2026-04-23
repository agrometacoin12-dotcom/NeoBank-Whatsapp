import { cookies } from 'next/headers';
import StatsCard from '@/components/StatsCard';
import Header from '@/components/Header';
import { formatDate } from '@/lib/utils';

interface Stats {
  totalUsers: number;
  activeUsers: number;
  totalTransactions: number;
  todayTransactions: number;
  totalVolume: string;
  todayVolume: string;
  currency: string;
}

interface RecentTransaction {
  id: string;
  reference: string;
  type: string;
  status: string;
  amount: string;
  createdAt: string;
  sender: { name: string | null; phone: string } | null;
  receiver: { name: string | null; phone: string } | null;
}

async function fetchStats(token: string): Promise<Stats | null> {
  try {
    const res = await fetch(
      `${process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:3001'}/api/admin/stats`,
      { headers: { Authorization: `Bearer ${token}` }, cache: 'no-store' },
    );
    const json = await res.json() as { success: boolean; data: Stats };
    return json.success ? json.data : null;
  } catch {
    return null;
  }
}

async function fetchRecentTransactions(token: string): Promise<RecentTransaction[]> {
  try {
    const res = await fetch(
      `${process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:3001'}/api/admin/transactions?page=1&limit=8`,
      { headers: { Authorization: `Bearer ${token}` }, cache: 'no-store' },
    );
    const json = await res.json() as { success: boolean; data: RecentTransaction[] };
    return json.success ? json.data : [];
  } catch {
    return [];
  }
}

export default async function DashboardPage() {
  const cookieStore = await cookies();
  const token = cookieStore.get('nb_token')?.value ?? '';

  const [stats, transactions] = await Promise.all([
    fetchStats(token),
    fetchRecentTransactions(token),
  ]);

  const STATUS_COLORS: Record<string, string> = {
    COMPLETED: 'text-green-600 bg-green-50',
    PENDING: 'text-yellow-600 bg-yellow-50',
    FAILED: 'text-red-600 bg-red-50',
    REVERSED: 'text-gray-600 bg-gray-100',
  };

  return (
    <div>
      <Header
        title="Overview"
        subtitle={`Last updated: ${new Date().toLocaleTimeString('en-NG')}`}
      />

      {/* Stats Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4 mb-8">
        <StatsCard
          label="Total Users"
          value={stats?.totalUsers ?? '—'}
          icon="👥"
          sub={`${stats?.activeUsers ?? 0} active`}
        />
        <StatsCard
          label="Total Volume"
          value={stats?.totalVolume ?? '—'}
          icon="💰"
          sub="All-time transfers"
          highlight
        />
        <StatsCard
          label="Today's Volume"
          value={stats?.todayVolume ?? '—'}
          icon="📈"
          sub={`${stats?.todayTransactions ?? 0} transactions today`}
        />
        <StatsCard
          label="All Transactions"
          value={stats?.totalTransactions ?? '—'}
          icon="📋"
        />
        <StatsCard
          label="Active Accounts"
          value={stats?.activeUsers ?? '—'}
          icon="✅"
        />
        <StatsCard
          label="Currency"
          value={stats?.currency ?? 'NGN'}
          icon="🌍"
          sub="Nigerian Naira"
        />
      </div>

      {/* Recent Transactions */}
      <div className="card overflow-hidden">
        <div className="px-5 py-4 border-b border-gray-100 flex items-center justify-between">
          <h2 className="font-semibold text-gray-800">Recent Transactions</h2>
          <a href="/dashboard/transactions" className="text-sm text-brand-600 hover:underline">
            View all →
          </a>
        </div>
        {transactions.length === 0 ? (
          <div className="p-8 text-center text-gray-400">No transactions yet</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-gray-50 text-left text-gray-500 text-xs uppercase tracking-wide">
                  <th className="px-5 py-3">Reference</th>
                  <th className="px-5 py-3">From</th>
                  <th className="px-5 py-3">To</th>
                  <th className="px-5 py-3">Amount</th>
                  <th className="px-5 py-3">Status</th>
                  <th className="px-5 py-3">Date</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-50">
                {transactions.map((tx) => (
                  <tr key={tx.id} className="hover:bg-gray-50 transition-colors">
                    <td className="px-5 py-3 font-mono text-xs text-gray-500">{tx.reference}</td>
                    <td className="px-5 py-3 text-gray-700">
                      {tx.sender?.name ?? tx.sender?.phone ?? '—'}
                    </td>
                    <td className="px-5 py-3 text-gray-700">
                      {tx.receiver?.name ?? tx.receiver?.phone ?? '—'}
                    </td>
                    <td className="px-5 py-3 font-semibold text-gray-900">₦{tx.amount}</td>
                    <td className="px-5 py-3">
                      <span
                        className={`badge ${STATUS_COLORS[tx.status] ?? 'bg-gray-100 text-gray-600'}`}
                      >
                        {tx.status}
                      </span>
                    </td>
                    <td className="px-5 py-3 text-gray-400 text-xs">{formatDate(tx.createdAt)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
