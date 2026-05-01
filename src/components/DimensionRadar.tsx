import {
  RadarChart, Radar, PolarGrid, PolarAngleAxis, ResponsiveContainer, Tooltip
} from 'recharts';
import type { Firm } from '../types';

interface Props {
  firms: Firm[];
}

interface TooltipPayload {
  name: string;
  value: number;
}

function CustomTooltip({ active, payload }: { active?: boolean; payload?: TooltipPayload[] }) {
  if (!active || !payload?.length) return null;
  return (
    <div className="bg-white border border-gray-200 rounded-lg px-3 py-2 shadow text-xs">
      {payload.map((p, i) => (
        <div key={i} className="text-ascend-navy font-semibold">{p.name}: {p.value}</div>
      ))}
    </div>
  );
}

export default function DimensionRadar({ firms }: Props) {
  const dims = [
    { key: 'accessControl',     label: 'Access Control' },
    { key: 'pipelineIntegrity', label: 'Pipeline' },
    { key: 'auditTrail',        label: 'Audit Trail' },
    { key: 'compliance',        label: 'Compliance' },
  ] as const;

  // Aggregate average per dimension
  const data = dims.map(d => ({
    dimension: d.label,
    avg: Math.round(firms.reduce((sum, f) => sum + f.scores[d.key], 0) / firms.length),
    min: Math.min(...firms.map(f => f.scores[d.key])),
  }));

  return (
    <div className="card p-5">
      <h2 className="text-sm font-semibold text-ascend-navy mb-4">Portfolio Dimension Averages</h2>
      <ResponsiveContainer width="100%" height={220}>
        <RadarChart data={data} margin={{ top: 10, right: 20, bottom: 10, left: 20 }}>
          <PolarGrid stroke="#e5e7eb" />
          <PolarAngleAxis dataKey="dimension" tick={{ fontSize: 11, fill: '#4a5464' }} />
          <Tooltip content={<CustomTooltip />} />
          <Radar
            name="Avg score"
            dataKey="avg"
            stroke="#2a60bc"
            fill="#2a60bc"
            fillOpacity={0.15}
            strokeWidth={2}
          />
          <Radar
            name="Worst firm"
            dataKey="min"
            stroke="#dc2626"
            fill="#dc2626"
            fillOpacity={0.08}
            strokeWidth={1.5}
            strokeDasharray="4 2"
          />
        </RadarChart>
      </ResponsiveContainer>
      <div className="flex gap-4 text-xs text-ascend-muted mt-1">
        <span className="flex items-center gap-1">
          <span className="w-4 border-b-2 border-ascend-blue inline-block" /> Avg
        </span>
        <span className="flex items-center gap-1">
          <span className="w-4 border-b-2 border-red-500 border-dashed inline-block" /> Worst firm
        </span>
      </div>
    </div>
  );
}
