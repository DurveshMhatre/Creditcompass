import fs from 'node:fs';
import path from 'node:path';
import { redactSecrets } from './guards/secret.mjs';

/**
 * Appends a redacted JSONL audit entry to <projectRoot>/.guardrails/audit.jsonl.
 * Never throws and never logs file contents.
 * @param {string} projectRoot
 * @param {object | null} policy
 * @param {{ tool: string, decision: string, tier: string, ruleId: string, reason: string }} entry
 */
export function writeAuditEntry(projectRoot, policy, entry) {
  if (!projectRoot || typeof projectRoot !== 'string') return;
  try {
    const guardDir = path.join(projectRoot, '.guardrails');
    fs.mkdirSync(guardDir, { recursive: true });
    const auditPath = path.join(guardDir, 'audit.jsonl');
    const record = {
      ts: new Date().toISOString(),
      tool: entry.tool ?? 'unknown',
      decision: entry.decision,
      tier: entry.tier ?? 'unknown',
      ruleId: entry.ruleId ?? 'unknown',
      reason: redactSecrets(String(entry.reason ?? ''), policy)
    };
    fs.appendFileSync(auditPath, JSON.stringify(record) + '\n', 'utf8');
  } catch {
    // Audit-write failure must never turn a deny/ask into an allow (A9)
  }
}
