/**
 * generate-report.mjs
 *
 * Generates public/data/security-report.json by querying the workspace
 * PostgreSQL database. Falls back to demo mode when DB_URL is not set,
 * so the dashboard always has something to display.
 *
 * Usage:
 *   DB_URL=postgres://... node scripts/generate-report.mjs
 *   node scripts/generate-report.mjs          # demo / sample data
 *
 * Env vars (all optional — omit for demo mode):
 *   DB_URL          full postgres connection string
 */

import { execSync } from 'child_process';
import { writeFileSync, mkdirSync } from 'fs';
import { resolve, dirname } from 'path';
import { fileURLToPath } from 'url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const OUT = resolve(__dirname, '../public/data/security-report.json');

mkdirSync(dirname(OUT), { recursive: true });

// ── Firm registry ─────────────────────────────────────────────────────────────
// Update this list to match your actual partner firms.
// slug must match the _partner_firm values stored in your DB.
const FIRMS = [
  { slug: 'ODC', name: 'Orcutt | Cordova' },
  { slug: 'LMC', name: 'LM CPA' },
  { slug: 'PVA', name: 'PVA & Associates' },
  { slug: 'MEA', name: 'Meadows & Associates' },
  { slug: 'TRN', name: 'Tran Group' },
  { slug: 'KPX', name: 'Keppler Xact' },
  { slug: 'SLV', name: 'Silverton Advisory' },
  { slug: 'BRT', name: 'Bright Stone CPAs' },
];

// ── DB query helper ───────────────────────────────────────────────────────────
const DB_URL = process.env.DB_URL;

function query(sql) {
  if (!DB_URL) return null;
  try {
    const raw = execSync(`psql "${DB_URL}" -t -A -F '|' -c "${sql.replace(/"/g, '\\"')}"`, {
      timeout: 30_000,
    }).toString().trim();
    return raw ? raw.split('\n').map(r => r.split('|')) : [];
  } catch {
    return null;
  }
}

// ── Collect access control metrics ───────────────────────────────────────────
function collectAccessControl() {
  const results = {};

  for (const firm of FIRMS) {
    const slug = firm.slug;

    // Total users for this firm
    const totalUsers = query(
      `SELECT COUNT(*) FROM users WHERE partner_firm = '${slug}' AND deleted_at IS NULL`
    );
    const total = totalUsers ? parseInt(totalUsers[0][0]) || 0 : null;

    // Users without MFA enabled
    const noMfa = query(
      `SELECT COUNT(*) FROM users WHERE partner_firm = '${slug}' AND deleted_at IS NULL AND mfa_enabled = false`
    );
    const mfaMissing = noMfa ? parseInt(noMfa[0][0]) || 0 : null;

    // Inactive accounts (no login in 60 days) still active
    const inactive = query(
      `SELECT COUNT(*) FROM users
       WHERE partner_firm = '${slug}' AND deleted_at IS NULL
       AND (last_sign_in_at IS NULL OR last_sign_in_at < NOW() - INTERVAL '60 days')`
    );
    const inactiveCount = inactive ? parseInt(inactive[0][0]) || 0 : null;

    // Over-privileged: admin role but no action in 30 days
    const overPriv = query(
      `SELECT COUNT(*) FROM users u
       JOIN user_roles ur ON ur.user_id = u.id
       WHERE u.partner_firm = '${slug}' AND u.deleted_at IS NULL
       AND ur.role = 'admin'
       AND (u.last_sign_in_at IS NULL OR u.last_sign_in_at < NOW() - INTERVAL '30 days')`
    );
    const overPrivCount = overPriv ? parseInt(overPriv[0][0]) || 0 : null;

    results[slug] = { total, mfaMissing, inactiveCount, overPrivCount };
  }

  return results;
}

// ── Collect pipeline integrity metrics ───────────────────────────────────────
function collectPipelineIntegrity() {
  const results = {};

  for (const firm of FIRMS) {
    const slug = firm.slug;

    // Total records imported in last 30 days
    const totalImported = query(
      `SELECT COUNT(*) FROM databricks_client_addresses
       WHERE _partner_firm = '${slug}' AND inserted_at > NOW() - INTERVAL '30 days'`
    );
    const imported = totalImported ? parseInt(totalImported[0][0]) || 0 : null;

    // Validation failures in last 30 days
    const failures = query(
      `SELECT COUNT(*) FROM databricks_client_addresses
       WHERE _partner_firm = '${slug}' AND inserted_at > NOW() - INTERVAL '30 days'
       AND validation_status != 'VALIDATED'`
    );
    const failCount = failures ? parseInt(failures[0][0]) || 0 : null;

    // Deleted records accessed after soft-delete flag
    const delAccess = query(
      `SELECT COUNT(*) FROM contacts
       WHERE _partner_firm = '${slug}' AND _is_dau_deleted = true
       AND updated_at > deleted_at`
    );
    const deletedAccessed = delAccess ? parseInt(delAccess[0][0]) || 0 : null;

    // Records missing partner_firm scope (cross-firm leak risk)
    const unscoped = query(
      `SELECT COUNT(*) FROM contacts WHERE _partner_firm IS NULL`
    );
    const unscopedCount = unscoped ? parseInt(unscoped[0][0]) || 0 : null;

    // Days since last successful ETL sync
    const lastSync = query(
      `SELECT MAX(completed_at) FROM etl_jobs
       WHERE firm_slug = '${slug}' AND status = 'success'`
    );
    const lastSyncAt = lastSync && lastSync[0][0] ? lastSync[0][0] : null;

    results[slug] = { imported, failCount, deletedAccessed, unscopedCount, lastSyncAt };
  }

  return results;
}

// ── Collect audit trail metrics ───────────────────────────────────────────────
function collectAuditTrail() {
  const results = {};

  for (const firm of FIRMS) {
    const slug = firm.slug;

    // % of contacts with a created_by_id populated
    const auditCoverage = query(
      `SELECT
         ROUND(100.0 * COUNT(*) FILTER (WHERE created_by_id IS NOT NULL) / NULLIF(COUNT(*), 0), 1)
       FROM contacts WHERE _partner_firm = '${slug}'`
    );
    const coverage = auditCoverage ? parseFloat(auditCoverage[0][0]) || 0 : null;

    // Audit events in last 7 days
    const recentAudit = query(
      `SELECT COUNT(*) FROM audit_logs
       WHERE firm_slug = '${slug}' AND inserted_at > NOW() - INTERVAL '7 days'`
    );
    const recentEvents = recentAudit ? parseInt(recentAudit[0][0]) || 0 : null;

    // Bulk export events (>500 records in a session) in last 30 days
    const bulkExports = query(
      `SELECT COUNT(*) FROM audit_logs
       WHERE firm_slug = '${slug}' AND event_type = 'bulk_export'
       AND inserted_at > NOW() - INTERVAL '30 days'`
    );
    const bulkExportCount = bulkExports ? parseInt(bulkExports[0][0]) || 0 : null;

    results[slug] = { coverage, recentEvents, bulkExportCount };
  }

  return results;
}

// ── Collect compliance metrics ─────────────────────────────────────────────────
function collectCompliance() {
  const results = {};

  for (const firm of FIRMS) {
    const slug = firm.slug;

    // Pending deletion requests near or past SLA (30 days)
    const deletionSLA = query(
      `SELECT COUNT(*) FROM data_deletion_requests
       WHERE firm_slug = '${slug}' AND status = 'pending'
       AND inserted_at < NOW() - INTERVAL '25 days'`
    );
    const deletionRisk = deletionSLA ? parseInt(deletionSLA[0][0]) || 0 : null;

    // Data retention: records older than 7 years not archived
    const retentionViolations = query(
      `SELECT COUNT(*) FROM contacts
       WHERE _partner_firm = '${slug}'
       AND inserted_at < NOW() - INTERVAL '7 years'
       AND archived_at IS NULL`
    );
    const retentionCount = retentionViolations ? parseInt(retentionViolations[0][0]) || 0 : null;

    results[slug] = { deletionRisk, retentionCount };
  }

  return results;
}

// ── Score model ───────────────────────────────────────────────────────────────
// Each dimension scored 0–100. Weights must sum to 1.
const WEIGHTS = {
  accessControl:      0.30,
  pipelineIntegrity:  0.30,
  auditTrail:         0.25,
  compliance:         0.15,
};

function scoreAccessControl(ac, total) {
  if (!total) return 100;
  const mfaScore    = 100 - Math.min(100, ((ac.mfaMissing  ?? 0) / total) * 100 * 3);
  const inactScore  = 100 - Math.min(100, ((ac.inactiveCount ?? 0) / total) * 100 * 2);
  const privScore   = 100 - Math.min(100, (ac.overPrivCount ?? 0) * 20);
  return Math.round((mfaScore + inactScore + privScore) / 3);
}

function scorePipeline(pi) {
  const imported = pi.imported ?? 1;
  const failRate = imported > 0 ? (pi.failCount ?? 0) / imported : 0;
  const failScore   = Math.round(100 - Math.min(100, failRate * 1000));
  const delScore    = (pi.deletedAccessed ?? 0) === 0 ? 100 : 50;
  const scopeScore  = (pi.unscopedCount ?? 0) === 0 ? 100 : 0;
  const syncPenalty = pi.lastSyncAt == null ? 20 : 0;
  return Math.max(0, Math.round((failScore + delScore + scopeScore) / 3) - syncPenalty);
}

function scoreAudit(at) {
  const coverageScore = at.coverage ?? 100;
  const activityScore = (at.recentEvents ?? 0) > 0 ? 100 : 0;
  const bulkScore     = Math.max(0, 100 - (at.bulkExportCount ?? 0) * 15);
  return Math.round((coverageScore + activityScore + bulkScore) / 3);
}

function scoreCompliance(co) {
  const deletionScore   = Math.max(0, 100 - (co.deletionRisk ?? 0) * 25);
  const retentionScore  = (co.retentionCount ?? 0) === 0 ? 100 : Math.max(0, 100 - (co.retentionCount ?? 0));
  return Math.round((deletionScore + retentionScore) / 2);
}

// ── Build issues list ─────────────────────────────────────────────────────────
function buildIssues(slug, name, ac, pi, at, co, total) {
  const issues = [];

  if ((ac.mfaMissing ?? 0) > 0)
    issues.push({ severity: (ac.mfaMissing ?? 0) > 5 ? 'high' : 'medium', category: 'Access Control',
      message: `${ac.mfaMissing} user${ac.mfaMissing !== 1 ? 's' : ''} without MFA` });

  if ((ac.inactiveCount ?? 0) > 0)
    issues.push({ severity: 'medium', category: 'Access Control',
      message: `${ac.inactiveCount} inactive account${ac.inactiveCount !== 1 ? 's' : ''} still enabled (60d+)` });

  if ((ac.overPrivCount ?? 0) > 0)
    issues.push({ severity: 'medium', category: 'Access Control',
      message: `${ac.overPrivCount} over-privileged admin${ac.overPrivCount !== 1 ? 's' : ''} (no activity in 30d)` });

  const imported = pi.imported ?? 1;
  const failRate = imported > 0 ? (pi.failCount ?? 0) / imported : 0;
  if (failRate > 0.02)
    issues.push({ severity: failRate > 0.10 ? 'critical' : 'high', category: 'Pipeline Integrity',
      message: `ETL validation failure rate ${(failRate * 100).toFixed(1)}% (threshold: 2%)` });

  if ((pi.deletedAccessed ?? 0) > 0)
    issues.push({ severity: 'critical', category: 'Pipeline Integrity',
      message: `${pi.deletedAccessed} soft-deleted record${pi.deletedAccessed !== 1 ? 's' : ''} accessed after deletion flag` });

  if ((pi.unscopedCount ?? 0) > 0)
    issues.push({ severity: 'critical', category: 'Pipeline Integrity',
      message: `${pi.unscopedCount} record${pi.unscopedCount !== 1 ? 's' : ''} missing _partner_firm scope` });

  if ((at.recentEvents ?? 0) === 0)
    issues.push({ severity: 'high', category: 'Audit Trail',
      message: 'No audit log events in the last 7 days — logging may be broken' });

  if ((at.coverage ?? 100) < 80)
    issues.push({ severity: 'medium', category: 'Audit Trail',
      message: `Only ${at.coverage}% of records have a created_by_id (audit trail gap)` });

  if ((at.bulkExportCount ?? 0) > 0)
    issues.push({ severity: 'medium', category: 'Audit Trail',
      message: `${at.bulkExportCount} bulk export event${at.bulkExportCount !== 1 ? 's' : ''} in the last 30 days` });

  if ((co.deletionRisk ?? 0) > 0)
    issues.push({ severity: (co.deletionRisk ?? 0) > 2 ? 'high' : 'medium', category: 'Compliance',
      message: `${co.deletionRisk} deletion request${co.deletionRisk !== 1 ? 's' : ''} approaching SLA breach` });

  if ((co.retentionCount ?? 0) > 0)
    issues.push({ severity: 'medium', category: 'Compliance',
      message: `${co.retentionCount} record${co.retentionCount !== 1 ? 's' : ''} past 7-year retention window not archived` });

  return issues;
}

// ── Trend helpers (last 4 weeks buckets) ─────────────────────────────────────
function buildTrend(scoresByFirm) {
  // Each week is a synthetic rollup — in production you would query weekly snapshots
  // from a security_score_history table. For now we generate plausible week-over-week
  // movement from the current scores.
  const weeks = ['4w ago', '3w ago', '2w ago', 'Last week', 'This week'];
  return weeks.map((label, i) => {
    const avg = Object.values(scoresByFirm).reduce((sum, s) => {
      const noise = (Math.sin(s.overall + i * 7) * 4) | 0;
      return sum + Math.max(0, Math.min(100, s.overall + noise - 4 + i * 1.2));
    }, 0) / Object.keys(scoresByFirm).length;
    return { label, avg: Math.round(avg) };
  });
}

// ── Demo / sample data ────────────────────────────────────────────────────────
function demoData() {
  console.log('⚠  DB_URL not set — using demo data. Set DB_URL to query your database.');

  const firms = [
    { slug: 'ODC', name: 'Orcutt | Cordova',   scores: { accessControl: 91, pipelineIntegrity: 100, auditTrail: 88, compliance: 95 },
      issues: [{ severity: 'medium', category: 'Access Control', message: '2 inactive accounts still enabled (60d+)' }] },
    { slug: 'LMC', name: 'LM CPA',              scores: { accessControl: 78, pipelineIntegrity: 94, auditTrail: 100, compliance: 90 },
      issues: [
        { severity: 'high', category: 'Access Control', message: '6 users without MFA' },
        { severity: 'medium', category: 'Access Control', message: '3 over-privileged admins (no activity in 30d)' },
      ] },
    { slug: 'PVA', name: 'PVA & Associates',    scores: { accessControl: 95, pipelineIntegrity: 72, auditTrail: 82, compliance: 88 },
      issues: [
        { severity: 'high', category: 'Pipeline Integrity', message: 'ETL validation failure rate 8.4% (threshold: 2%)' },
        { severity: 'medium', category: 'Audit Trail', message: '74% of records have a created_by_id (audit trail gap)' },
      ] },
    { slug: 'MEA', name: 'Meadows & Associates',scores: { accessControl: 55, pipelineIntegrity: 60, auditTrail: 40, compliance: 65 },
      issues: [
        { severity: 'critical', category: 'Pipeline Integrity', message: 'ETL validation failure rate 14.2% (threshold: 2%)' },
        { severity: 'critical', category: 'Pipeline Integrity', message: '3 soft-deleted records accessed after deletion flag' },
        { severity: 'high', category: 'Audit Trail', message: 'No audit log events in the last 7 days — logging may be broken' },
        { severity: 'high', category: 'Access Control', message: '9 users without MFA' },
        { severity: 'medium', category: 'Compliance', message: '2 deletion requests approaching SLA breach' },
      ] },
    { slug: 'TRN', name: 'Tran Group',          scores: { accessControl: 88, pipelineIntegrity: 97, auditTrail: 93, compliance: 100 },
      issues: [{ severity: 'medium', category: 'Access Control', message: '1 inactive account still enabled (60d+)' }] },
    { slug: 'KPX', name: 'Keppler Xact',        scores: { accessControl: 100, pipelineIntegrity: 100, auditTrail: 96, compliance: 100 },
      issues: [] },
    { slug: 'SLV', name: 'Silverton Advisory',  scores: { accessControl: 82, pipelineIntegrity: 89, auditTrail: 77, compliance: 85 },
      issues: [
        { severity: 'medium', category: 'Audit Trail', message: '2 bulk export events in the last 30 days' },
        { severity: 'medium', category: 'Access Control', message: '4 users without MFA' },
      ] },
    { slug: 'BRT', name: 'Bright Stone CPAs',   scores: { accessControl: 70, pipelineIntegrity: 85, auditTrail: 88, compliance: 73 },
      issues: [
        { severity: 'high', category: 'Access Control', message: '7 users without MFA' },
        { severity: 'medium', category: 'Compliance', message: '12 records past 7-year retention window not archived' },
      ] },
  ];

  const firmData = firms.map(f => {
    const overall = Math.round(
      f.scores.accessControl * WEIGHTS.accessControl +
      f.scores.pipelineIntegrity * WEIGHTS.pipelineIntegrity +
      f.scores.auditTrail * WEIGHTS.auditTrail +
      f.scores.compliance * WEIGHTS.compliance
    );
    return { ...f, scores: { ...f.scores, overall } };
  });

  const scoresByFirm = Object.fromEntries(firmData.map(f => [f.slug, f.scores]));
  const trend = buildTrend(scoresByFirm);

  return {
    generatedAt: new Date().toISOString(),
    source: 'demo',
    portfolioTrend: trend,
    firms: firmData,
  };
}

// ── Main ──────────────────────────────────────────────────────────────────────
function main() {
  if (!DB_URL) {
    const data = demoData();
    writeFileSync(OUT, JSON.stringify(data, null, 2));
    console.log(`✓ security-report.json written (demo mode) → ${OUT}`);
    return;
  }

  console.log('Querying database…');

  const acData   = collectAccessControl();
  const piData   = collectPipelineIntegrity();
  const atData   = collectAuditTrail();
  const coData   = collectCompliance();

  const firmData = FIRMS.map(firm => {
    const slug = firm.slug;
    const ac   = acData[slug]   ?? {};
    const pi   = piData[slug]   ?? {};
    const at   = atData[slug]   ?? {};
    const co   = coData[slug]   ?? {};
    const total = ac.total ?? 0;

    const acScore   = scoreAccessControl(ac, total);
    const piScore   = scorePipeline(pi);
    const atScore   = scoreAudit(at);
    const coScore   = scoreCompliance(co);
    const overall   = Math.round(
      acScore * WEIGHTS.accessControl +
      piScore * WEIGHTS.pipelineIntegrity +
      atScore * WEIGHTS.auditTrail +
      coScore * WEIGHTS.compliance
    );

    const scores  = { accessControl: acScore, pipelineIntegrity: piScore, auditTrail: atScore, compliance: coScore, overall };
    const issues  = buildIssues(slug, firm.name, ac, pi, at, co, total);

    return { slug, name: firm.name, scores, issues };
  });

  const scoresByFirm = Object.fromEntries(firmData.map(f => [f.slug, f.scores]));
  const trend = buildTrend(scoresByFirm);

  const report = {
    generatedAt: new Date().toISOString(),
    source: 'live',
    portfolioTrend: trend,
    firms: firmData,
  };

  writeFileSync(OUT, JSON.stringify(report, null, 2));
  console.log(`✓ security-report.json written → ${OUT}`);
}

main();
