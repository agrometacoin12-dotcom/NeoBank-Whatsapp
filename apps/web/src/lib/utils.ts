export function formatCurrency(amount: number | string): string {
  const num = typeof amount === 'string' ? parseFloat(amount) : amount;
  if (isNaN(num)) return '₦0.00';
  return `₦${num.toLocaleString('en-NG', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

export function formatDate(date: string | Date): string {
  return new Date(date).toLocaleString('en-NG', {
    year: 'numeric',
    month: 'short',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function cn(...classes: (string | undefined | false | null)[]): string {
  return classes.filter(Boolean).join(' ');
}

export function statusColor(status: string): string {
  const map: Record<string, string> = {
    ACTIVE: 'bg-green-100 text-green-800',
    COMPLETED: 'bg-green-100 text-green-800',
    PENDING: 'bg-yellow-100 text-yellow-800',
    SUSPENDED: 'bg-orange-100 text-orange-800',
    BLOCKED: 'bg-red-100 text-red-800',
    FAILED: 'bg-red-100 text-red-800',
    FROZEN: 'bg-blue-100 text-blue-800',
    REVERSED: 'bg-gray-100 text-gray-800',
  };
  return map[status] ?? 'bg-gray-100 text-gray-600';
}

export function txTypeIcon(type: string): string {
  const map: Record<string, string> = {
    TRANSFER: '↗',
    DEPOSIT: '↙',
    WITHDRAWAL: '↗',
    FEE: '−',
    REVERSAL: '↩',
  };
  return map[type] ?? '·';
}
