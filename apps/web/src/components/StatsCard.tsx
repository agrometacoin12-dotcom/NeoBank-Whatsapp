interface StatsCardProps {
  label: string;
  value: string | number;
  icon: string;
  sub?: string;
  highlight?: boolean;
}

export default function StatsCard({ label, value, icon, sub, highlight }: StatsCardProps) {
  return (
    <div
      className={`card p-5 flex items-start justify-between ${highlight ? 'border-brand-200 bg-brand-50' : ''}`}
    >
      <div>
        <p className="text-sm text-gray-500 font-medium">{label}</p>
        <p className={`text-2xl font-bold mt-1 ${highlight ? 'text-brand-700' : 'text-gray-900'}`}>
          {value}
        </p>
        {sub && <p className="text-xs text-gray-400 mt-0.5">{sub}</p>}
      </div>
      <span className="text-3xl">{icon}</span>
    </div>
  );
}
