import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { canonicalCompareKey } from './guards/path.mjs';

function normalizePlanRelPath(p) {
  return canonicalCompareKey(p.replace(/^\.\//, ''));
}

/**
 * Approves a proposal in docs/plans/<planId>.json and writes .guardrails/approvals/<planId>.json.
 * Requires interactive TTY AND exact 8-char sha256 prefix confirmation.
 */
export function approvePlan({
  projectRoot,
  policy,
  planId,
  confirmPrefix,
  isTTY = Boolean(process.stdin.isTTY && process.stdout.isTTY),
  ttlMinutes
}) {
  if (!isTTY) {
    return {
      ok: false,
      error: 'Refused: guard approve requires an interactive TTY on stdin and stdout.'
    };
  }

  if (!planId || !/^[a-zA-Z0-9._-]+$/.test(planId)) {
    return { ok: false, error: 'Invalid planId.' };
  }

  const proposalsDir = path.join(projectRoot, policy.plans?.proposalsDir ?? 'docs/plans');
  const approvalsDir = path.join(projectRoot, policy.plans?.approvalsDir ?? '.guardrails/approvals');
  const proposalPath = path.join(proposalsDir, `${planId}.json`);

  let proposalBytes;
  try {
    proposalBytes = fs.readFileSync(proposalPath);
  } catch (err) {
    return { ok: false, error: `Cannot read proposal ${proposalPath}: ${err.code || err.message}` };
  }

  let proposal;
  try {
    proposal = JSON.parse(proposalBytes.toString('utf8'));
  } catch {
    return { ok: false, error: 'Proposal is not valid JSON.' };
  }

  if (!Array.isArray(proposal.files) || proposal.files.some((f) => typeof f !== 'string' || !f.trim())) {
    return { ok: false, error: 'Proposal must contain a non-empty string array "files".' };
  }

  const sha256 = crypto.createHash('sha256').update(proposalBytes).digest('hex');
  if (typeof confirmPrefix !== 'string' || confirmPrefix.toLowerCase() !== sha256.slice(0, 8)) {
    return {
      ok: false,
      error: `Hash confirmation failed. Expected first 8 chars: ${sha256.slice(0, 8)}`
    };
  }

  const ttl = typeof ttlMinutes === 'number' ? ttlMinutes : (policy.plans?.defaultTtlMinutes ?? 240);
  const now = Date.now();
  const approval = {
    id: planId,
    proposalSha256: sha256,
    files: proposal.files.map((f) => f.replaceAll('\\', '/').replace(/^\.\//, '')),
    approvedAt: new Date(now).toISOString(),
    expiresAt: new Date(now + ttl * 60_000).toISOString()
  };

  fs.mkdirSync(approvalsDir, { recursive: true });
  const approvalPath = path.join(approvalsDir, `${planId}.json`);
  const tmpPath = path.join(approvalsDir, `.${planId}.json.tmp.${process.pid}`);
  fs.writeFileSync(tmpPath, JSON.stringify(approval, null, 2), 'utf8');
  fs.renameSync(tmpPath, approvalPath);

  return { ok: true, approval, approvalPath };
}

/**
 * Checks if `relTarget` (relative to projectRoot) is covered by an unexpired approval
 * whose proposal sha256 still matches the proposal file on disk.
 */
export function isFileApproved(projectRoot, policy, relTarget) {
  const proposalsDir = path.join(projectRoot, policy.plans?.proposalsDir ?? 'docs/plans');
  const approvalsDir = path.join(projectRoot, policy.plans?.approvalsDir ?? '.guardrails/approvals');

  let entries;
  try {
    entries = fs.readdirSync(approvalsDir, { withFileTypes: true });
  } catch {
    return { approved: false, reason: 'No approvals directory found.' };
  }

  const targetKey = normalizePlanRelPath(relTarget);
  const now = Date.now();

  for (const entry of entries) {
    if (!entry.isFile() || !entry.name.endsWith('.json')) continue;
    const approvalPath = path.join(approvalsDir, entry.name);
    let approval;
    try {
      approval = JSON.parse(fs.readFileSync(approvalPath, 'utf8'));
    } catch {
      continue;
    }

    if (!approval || typeof approval.id !== 'string' || typeof approval.proposalSha256 !== 'string') {
      continue;
    }

    const exp = Date.parse(approval.expiresAt);
    if (!Number.isFinite(exp) || now >= exp) {
      continue;
    }

    const proposalPath = path.join(proposalsDir, `${approval.id}.json`);
    let currentHash;
    try {
      const bytes = fs.readFileSync(proposalPath);
      currentHash = crypto.createHash('sha256').update(bytes).digest('hex');
    } catch {
      continue;
    }

    if (currentHash !== approval.proposalSha256) {
      continue;
    }

    const approvedFiles = Array.isArray(approval.files) ? approval.files : [];
    if (approvedFiles.some((f) => normalizePlanRelPath(f) === targetKey)) {
      return { approved: true, planId: approval.id };
    }
  }

  return { approved: false, reason: `File "${relTarget}" is not covered by any valid, unexpired approved plan.` };
}
