import type { Severity } from '../types';

const MAP: Record<Severity, { label: string; cls: string }> = {
  critical: { label: 'Critical', cls: 'bg-red-100 text-red-700 border-red-200' },
  high:     { label: 'High',     cls: 'bg-orange-100 text-orange-700 border-orange-200' },
  medium:   { label: 'Medium',   cls: 'bg-yellow-100 text-yellow-700 border-yellow-200' },
  low:      { label: 'Low',      cls: 'bg-green-100 text-green-700 border-green-200' },
};

export default function SeverityBadge({ severity }: { severity: Severity }) {
  const { label, cls } = MAP[severity];
  return (
    <span className={`text-xs font-semibold px-2 py-0.5 rounded border ${cls}`}>
      {label}
    </span>
  );
}
