interface Props {
  score: number;
  size?: 'sm' | 'md' | 'lg';
}

function scoreColor(score: number) {
  if (score >= 90) return { ring: 'border-green-400',  text: 'text-green-700',  bg: 'bg-green-50' };
  if (score >= 75) return { ring: 'border-yellow-400', text: 'text-yellow-700', bg: 'bg-yellow-50' };
  if (score >= 55) return { ring: 'border-orange-400', text: 'text-orange-700', bg: 'bg-orange-50' };
  return              { ring: 'border-red-500',    text: 'text-red-700',    bg: 'bg-red-50' };
}

export default function ScoreBadge({ score, size = 'md' }: Props) {
  const c = scoreColor(score);
  const sizeClass = size === 'lg'
    ? 'w-16 h-16 text-xl font-bold border-4'
    : size === 'sm'
    ? 'w-9 h-9 text-xs font-semibold border-2'
    : 'w-12 h-12 text-base font-bold border-[3px]';

  return (
    <div className={`rounded-full flex items-center justify-center ${sizeClass} ${c.ring} ${c.text} ${c.bg}`}>
      {score}
    </div>
  );
}
