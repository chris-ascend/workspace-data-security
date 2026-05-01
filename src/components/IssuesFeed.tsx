import type { Firm, Issue, Severity } from '../types';
import SeverityBadge from './SeverityBadge';

interface FlatIssue extends Issue {
  firmName: string;
  firmSlug: string;
}

interface Props {
  firms: Firm[];
  onSelectFirm: (slug: string) => void;
}

const SEVERITY_ORDER: Severity[] = ['critical', 'high', 'medium', 'low'];

export default function IssuesFeed({ firms, onSelectFirm }: Props) {
  const allIssues: FlatIssue[] = firms.flatMap(f =>
    f.issues.map(i => ({ ...i, firmName: f.name, firmSlug: f.slug }))
  );

  const sorted = [...allIssues].sort(
    (a, b) => SEVERITY_ORDER.indexOf(a.severity) - SEVERITY_ORDER.indexOf(b.severity)
  );

  if (sorted.length === 0) {
    return (
      <div className="card p-6 text-center text-sm text-ascend-muted">
        No open issues across all firms.
      </div>
    );
  }

  return (
    <div className="card divide-y divide-gray-100">
      {sorted.map((issue, i) => (
        <div key={i} className="flex items-start gap-3 px-5 py-3 hover:bg-gray-50 transition-colors">
          <SeverityBadge severity={issue.severity} />
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2">
              <button
                onClick={() => onSelectFirm(issue.firmSlug)}
                className="text-xs font-semibold text-ascend-blue hover:underline"
              >
                {issue.firmName}
              </button>
              <span className="text-xs text-ascend-muted">· {issue.category}</span>
            </div>
            <p className="text-sm text-ascend-navy mt-0.5">{issue.message}</p>
          </div>
        </div>
      ))}
    </div>
  );
}
