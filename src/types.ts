export type Severity = 'critical' | 'high' | 'medium' | 'low';

export interface Issue {
  severity: Severity;
  category: string;
  message: string;
}

export interface FirmScores {
  accessControl: number;
  pipelineIntegrity: number;
  auditTrail: number;
  compliance: number;
  overall: number;
}

export interface Firm {
  slug: string;
  name: string;
  scores: FirmScores;
  issues: Issue[];
}

export interface TrendPoint {
  label: string;
  avg: number;
}

export interface SecurityReport {
  generatedAt: string;
  source: 'live' | 'demo';
  portfolioTrend: TrendPoint[];
  firms: Firm[];
}
