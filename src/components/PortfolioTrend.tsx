import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, ReferenceLine } from 'recharts';
import type { TrendPoint } from '../types';

interface Props {
  data: TrendPoint[];
}

interface TooltipPayload {
  value: number;
}

function CustomTooltip({ active, payload, label }: { active?: boolean; payload?: TooltipPayload[]; label?: string }) {
  if (!active || !payload?.length) return null;
  return (
    <div className="bg-white border border-gray-200 rounded-lg px-3 py-2 shadow-lg">
      <div className="text-xs text-ascend-muted mb-1">{label}</div>
      <div className="text-base font-bold text-ascend-navy">Portfolio avg: {payload[0].value}</div>
    </div>
  );
}

export default function PortfolioTrend({ data }: Props) {
  return (
    <div className="card p-5">
      <div className="flex items-baseline justify-between mb-4">
        <h2 className="text-sm font-semibold text-ascend-navy">Portfolio Score Trend</h2>
        <span className="text-xs text-ascend-muted">5-week rolling average</span>
      </div>
      <ResponsiveContainer width="100%" height={120}>
        <LineChart data={data} margin={{ top: 5, right: 10, bottom: 0, left: -20 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" vertical={false} />
          <XAxis dataKey="label" tick={{ fontSize: 10, fill: '#4a5464' }} axisLine={false} tickLine={false} />
          <YAxis domain={[50, 100]} tick={{ fontSize: 10, fill: '#4a5464' }} axisLine={false} tickLine={false} />
          <Tooltip content={<CustomTooltip />} />
          <ReferenceLine y={90} stroke="#16a34a" strokeDasharray="3 3" strokeOpacity={0.5} />
          <ReferenceLine y={75} stroke="#ca8a04" strokeDasharray="3 3" strokeOpacity={0.5} />
          <Line
            type="monotone"
            dataKey="avg"
            stroke="#2a60bc"
            strokeWidth={2.5}
            dot={{ fill: '#2a60bc', r: 4 }}
            activeDot={{ r: 6, fill: '#102556' }}
          />
        </LineChart>
      </ResponsiveContainer>
      <div className="flex gap-4 mt-2 text-xs text-ascend-muted">
        <span className="flex items-center gap-1"><span className="w-3 h-0.5 bg-green-400 inline-block" /> ≥ 90 Secure</span>
        <span className="flex items-center gap-1"><span className="w-3 h-0.5 bg-yellow-400 inline-block" /> ≥ 75 Review</span>
        <span className="flex items-center gap-1"><span className="w-3 h-0.5 bg-red-500 inline-block" /> &lt; 55 Critical</span>
      </div>
    </div>
  );
}
