import type { ReactNode } from 'react';

interface Props {
  label: string;
  value: string | number;
  sub?: string;
  icon?: ReactNode;
  accent?: 'green' | 'red' | 'yellow' | 'blue' | 'default';
}

const ACCENT: Record<NonNullable<Props['accent']>, string> = {
  green:   'text-green-700',
  red:     'text-red-600',
  yellow:  'text-yellow-600',
  blue:    'text-ascend-blue',
  default: 'text-ascend-navy',
};

export default function StatCard({ label, value, sub, icon, accent = 'default' }: Props) {
  return (
    <div className="card p-5 flex flex-col gap-1">
      {icon && <div className={`mb-1 ${ACCENT[accent]}`}>{icon}</div>}
      <div className={`text-3xl font-bold ${ACCENT[accent]}`}>{value}</div>
      <div className="text-xs font-semibold text-ascend-muted uppercase tracking-wide">{label}</div>
      {sub && <div className="text-xs text-ascend-muted">{sub}</div>}
    </div>
  );
}
