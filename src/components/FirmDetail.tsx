import type { Firm } from '../types';
import ScoreBadge from './ScoreBadge';
import DimensionBar from './DimensionBar';
import SeverityBadge from './SeverityBadge';
import { Shield, ShieldAlert, ShieldCheck, FileSearch } from 'lucide-react';

const DIMENSION_LABELS: Record<string, string> = {
  accessControl:     'Access Control',
  pipelineIntegrity: 'Pipeline Integrity',
  auditTrail:        'Audit Trail',
  compliance:        'Compliance',
};

const DIMENSION_ICONS: Record<string, React.ReactNode> = {
  accessControl:     <Shield className="w-4 h-4" />,
  pipelineIntegrity: <ShieldAlert className="w-4 h-4" />,
  auditTrail:        <FileSearch className="w-4 h-4" />,
  compliance:        <ShieldCheck className="w-4 h-4" />,
};

interface Props {
  firm: Firm;
  onClose: () => void;
}

export default function FirmDetail({ firm, onClose }: Props) {
  const dimensions = ['accessControl', 'pipelineIntegrity', 'auditTrail', 'compliance'] as const;

  const criticalIssues = firm.issues.filter(i => i.severity === 'critical');
  const otherIssues    = firm.issues.filter(i => i.severity !== 'critical');

  return (
    <div className="card p-6 space-y-6">
      {/* Header */}
      <div className="flex items-start justify-between">
        <div className="flex items-center gap-4">
          <ScoreBadge score={firm.scores.overall} size="lg" />
          <div>
            <h2 className="text-xl font-bold text-ascend-navy">{firm.name}</h2>
            <span className="text-sm text-ascend-muted">{firm.slug}</span>
          </div>
        </div>
        <button
          onClick={onClose}
          className="text-ascend-muted hover:text-ascend-navy text-sm font-medium"
        >
          ✕ Close
        </button>
      </div>

      {/* Dimension scores */}
      <div>
        <h3 className="text-xs font-semibold uppercase tracking-wide text-ascend-muted mb-3">
          Security Dimensions
        </h3>
        <div className="space-y-3">
          {dimensions.map(dim => (
            <div key={dim} className="flex items-center gap-2">
              <span className="text-ascend-blue">{DIMENSION_ICONS[dim]}</span>
              <div className="flex-1">
                <DimensionBar
                  label={DIMENSION_LABELS[dim]}
                  score={firm.scores[dim]}
                />
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Issues */}
      {firm.issues.length === 0 ? (
        <div className="flex items-center gap-2 text-green-600 text-sm font-medium">
          <ShieldCheck className="w-4 h-4" />
          No open issues — this firm is fully compliant.
        </div>
      ) : (
        <div>
          <h3 className="text-xs font-semibold uppercase tracking-wide text-ascend-muted mb-3">
            Open Issues ({firm.issues.length})
          </h3>
          <div className="space-y-2">
            {[...criticalIssues, ...otherIssues].map((issue, i) => (
              <div
                key={i}
                className="flex items-start gap-3 p-3 bg-gray-50 rounded-lg border border-gray-100"
              >
                <SeverityBadge severity={issue.severity} />
                <div className="flex-1 min-w-0">
                  <span className="text-xs font-medium text-ascend-muted">{issue.category}</span>
                  <p className="text-sm text-ascend-navy mt-0.5">{issue.message}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
