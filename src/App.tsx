import { useState, useEffect } from 'react';
import { Shield, AlertTriangle, CheckCircle, Clock } from 'lucide-react';
import type { SecurityReport, Firm } from './types';
import PortfolioGrid from './components/PortfolioGrid';
import FirmDetail from './components/FirmDetail';
import IssuesFeed from './components/IssuesFeed';
import PortfolioTrend from './components/PortfolioTrend';
import DimensionRadar from './components/DimensionRadar';
import StatCard from './components/StatCard';

const DATA_URL = import.meta.env.BASE_URL + 'data/security-report.json';

export default function App() {
  const [report, setReport] = useState<SecurityReport | null>(null);
  const [selectedSlug, setSelectedSlug] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<'portfolio' | 'issues'>('portfolio');

  useEffect(() => {
    fetch(DATA_URL)
      .then(r => r.json())
      .then((d: SecurityReport) => setReport(d))
      .catch(console.error);
  }, []);

  if (!report) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-ascend-muted text-sm">Loading security report…</div>
      </div>
    );
  }

  const firms = report.firms;
  const selectedFirm: Firm | undefined = firms.find(f => f.slug === selectedSlug);

  const portfolioAvg = Math.round(firms.reduce((s, f) => s + f.scores.overall, 0) / firms.length);
  const secureCount  = firms.filter(f => f.scores.overall >= 90).length;
  const criticalCount = firms.filter(f => f.scores.overall < 55).length;
  const openIssues   = firms.reduce((s, f) => s + f.issues.length, 0);
  const critIssues   = firms.flatMap(f => f.issues).filter(i => i.severity === 'critical').length;

  const generatedAt = new Date(report.generatedAt).toLocaleString('en-US', {
    month: 'short', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit',
  });

  function handleSelectFirm(slug: string) {
    setSelectedSlug(slug === selectedSlug ? null : slug);
    setActiveTab('portfolio');
  }

  return (
    <div className="min-h-screen">
      {/* Nav */}
      <header className="bg-ascend-navy text-white px-6 py-4">
        <div className="max-w-7xl mx-auto flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Shield className="w-5 h-5 text-ascend-sky" />
            <span className="font-bold text-lg tracking-tight">Ascend · Data Security</span>
            {report.source === 'demo' && (
              <span className="text-xs bg-yellow-500/20 text-yellow-300 border border-yellow-500/30 px-2 py-0.5 rounded font-medium">
                Demo Data
              </span>
            )}
          </div>
          <div className="flex items-center gap-1.5 text-xs text-white/60">
            <Clock className="w-3 h-3" />
            Updated {generatedAt}
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-6 py-8 space-y-8">
        {/* KPI row */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
          <StatCard
            label="Portfolio Score"
            value={portfolioAvg}
            sub="weighted average across all firms"
            icon={<Shield className="w-5 h-5" />}
            accent={portfolioAvg >= 90 ? 'green' : portfolioAvg >= 75 ? 'yellow' : 'red'}
          />
          <StatCard
            label="Firms Secure"
            value={`${secureCount} / ${firms.length}`}
            sub="score ≥ 90"
            icon={<CheckCircle className="w-5 h-5" />}
            accent="green"
          />
          <StatCard
            label="Open Issues"
            value={openIssues}
            sub={critIssues > 0 ? `${critIssues} critical` : 'no critical issues'}
            icon={<AlertTriangle className="w-5 h-5" />}
            accent={critIssues > 0 ? 'red' : openIssues > 0 ? 'yellow' : 'green'}
          />
          <StatCard
            label="Firms at Risk"
            value={criticalCount}
            sub="score < 55 — needs immediate attention"
            icon={<AlertTriangle className="w-5 h-5" />}
            accent={criticalCount > 0 ? 'red' : 'green'}
          />
        </div>

        {/* Charts row */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <PortfolioTrend data={report.portfolioTrend} />
          <DimensionRadar firms={firms} />
        </div>

        {/* Tabs */}
        <div>
          <div className="flex gap-1 mb-4 border-b border-gray-200">
            {(['portfolio', 'issues'] as const).map(tab => (
              <button
                key={tab}
                onClick={() => setActiveTab(tab)}
                className={`px-4 py-2 text-sm font-medium border-b-2 transition-colors capitalize ${
                  activeTab === tab
                    ? 'border-ascend-blue text-ascend-blue'
                    : 'border-transparent text-ascend-muted hover:text-ascend-navy'
                }`}
              >
                {tab === 'portfolio' ? `All Firms (${firms.length})` : `Open Issues (${openIssues})`}
              </button>
            ))}
          </div>

          {activeTab === 'portfolio' && (
            <div className="space-y-4">
              <PortfolioGrid
                firms={firms}
                selectedSlug={selectedSlug}
                onSelect={handleSelectFirm}
              />
              {selectedFirm && (
                <FirmDetail firm={selectedFirm} onClose={() => setSelectedSlug(null)} />
              )}
            </div>
          )}

          {activeTab === 'issues' && (
            <IssuesFeed firms={firms} onSelectFirm={slug => {
              handleSelectFirm(slug);
              setActiveTab('portfolio');
            }} />
          )}
        </div>
      </main>
    </div>
  );
}
