import type { Firm } from '../types';
import ScoreBadge from './ScoreBadge';

interface Props {
  firms: Firm[];
  selectedSlug: string | null;
  onSelect: (slug: string) => void;
}

function statusLabel(score: number) {
  if (score >= 90) return { text: 'Secure',   cls: 'text-green-600' };
  if (score >= 75) return { text: 'Review',   cls: 'text-yellow-600' };
  if (score >= 55) return { text: 'At Risk',  cls: 'text-orange-600' };
  return              { text: 'Critical', cls: 'text-red-600' };
}

export default function PortfolioGrid({ firms, selectedSlug, onSelect }: Props) {
  const sorted = [...firms].sort((a, b) => a.scores.overall - b.scores.overall);

  return (
    <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
      {sorted.map(firm => {
        const { text, cls } = statusLabel(firm.scores.overall);
        const isSelected = firm.slug === selectedSlug;
        const openCount = firm.issues.length;
        const critCount = firm.issues.filter(i => i.severity === 'critical').length;

        return (
          <button
            key={firm.slug}
            onClick={() => onSelect(firm.slug)}
            className={`card p-4 text-left transition-all hover:shadow-md cursor-pointer ${
              isSelected ? 'ring-2 ring-ascend-blue shadow-md' : ''
            }`}
          >
            <div className="flex items-start justify-between mb-2">
              <ScoreBadge score={firm.scores.overall} size="md" />
              {critCount > 0 && (
                <span className="text-xs font-bold bg-red-100 text-red-700 px-1.5 py-0.5 rounded">
                  {critCount} CRIT
                </span>
              )}
            </div>
            <div className="font-semibold text-ascend-navy text-sm leading-tight">{firm.name}</div>
            <div className={`text-xs font-medium mt-0.5 ${cls}`}>{text}</div>
            {openCount > 0 && (
              <div className="text-xs text-ascend-muted mt-1">
                {openCount} open issue{openCount !== 1 ? 's' : ''}
              </div>
            )}
          </button>
        );
      })}
    </div>
  );
}
