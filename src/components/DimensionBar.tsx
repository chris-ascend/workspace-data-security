interface Props {
  label: string;
  score: number;
}

function barColor(score: number) {
  if (score >= 90) return 'bg-green-400';
  if (score >= 75) return 'bg-yellow-400';
  if (score >= 55) return 'bg-orange-400';
  return 'bg-red-500';
}

export default function DimensionBar({ label, score }: Props) {
  return (
    <div className="flex items-center gap-3">
      <span className="w-36 text-xs text-ascend-muted shrink-0">{label}</span>
      <div className="flex-1 bg-gray-100 rounded-full h-2">
        <div
          className={`h-2 rounded-full transition-all ${barColor(score)}`}
          style={{ width: `${score}%` }}
        />
      </div>
      <span className="w-7 text-xs font-semibold text-ascend-navy text-right">{score}</span>
    </div>
  );
}
