import path from 'node:path';
import { loadPolicy } from './policy.mjs';
import { normalizePayload } from './normalizer.mjs';
import { checkPath } from './guards/path.mjs';
import { checkSecrets, redactSecrets } from './guards/secret.mjs';
import { checkSelfProtection } from './guards/self-protection.mjs';
import { checkSql } from './guards/sql.mjs';
import { checkShell } from './guards/shell.mjs';
import { isFileApproved } from './plan-store.mjs';
import { recordAndCheckLoop } from './guards/loop-breaker.mjs';
import { writeAuditEntry } from './audit.mjs';

const MAX_STDIN_BYTES = 1024 * 1024; // 1 MB
const FAIL_CLOSED_REASON = 'guard error: stop and report to the human';

function formatOutput(decision, reason, mode = 'antigravity') {
  const safeReason = String(reason || FAIL_CLOSED_REASON).slice(0, 300);
  if (mode === 'generic') {
    const exitCode = decision === 'allow' ? 0 : 2;
    return {
      stdout: '',
      stderr: decision === 'allow' ? '' : `${safeReason}\n`,
      exitCode,
      decision,
      reason: safeReason
    };
  }
  if (mode === 'cursor') {
    const permission = decision === 'allow' ? 'allow' : decision === 'force_ask' ? 'ask' : 'deny';
    const payload =
      permission === 'allow'
        ? { permission: 'allow' }
        : { permission, user_message: safeReason, agent_message: safeReason };
    return {
      stdout: JSON.stringify(payload),
      stderr: '',
      exitCode: 0,
      decision,
      reason: safeReason
    };
  }
  return {
    stdout: JSON.stringify({ decision, reason: safeReason }),
    stderr: '',
    exitCode: 0,
    decision,
    reason: safeReason
  };
}

function decisionToTier(decision) {
  if (decision === 'allow') return 'auto';
  if (decision === 'force_ask') return 'ask';
  return 'never';
}

function evaluateNormalized(req, policy, projectRoot) {
  const ctx = { projectRoot, cwd: req.cwd || projectRoot, policy };

  // Unknown tool name => force_ask (A1)
  if (req.category === 'unknown') {
    return {
      decision: 'force_ask',
      ruleId: 'tool.unknown',
      reason: `Approval required: unrecognised tool "${req.toolName}".`
    };
  }

  // Write-capable tool with unrecognised args shape => deny (A1)
  if (req.category === 'write' && req.unknownArgsShape) {
    return {
      decision: 'deny',
      ruleId: 'tool.unknown_write_args',
      reason: 'Blocked: write-capable tool has unrecognised args shape (fail closed).'
    };
  }

  // 1. Secret guard (applies to all categories)
  const secretRes = checkSecrets(
    { paths: req.paths, contents: req.contents, command: req.command },
    ctx
  );
  if (secretRes.decision !== 'allow') return secretRes;

  // 2. Shell tools
  if (req.category === 'shell') {
    if (req.unknownArgsShape) {
      return {
        decision: 'deny',
        ruleId: 'tool.empty_shell_command',
        reason: 'Blocked: shell tool invoked without a valid command.'
      };
    }
    const sqlRes = checkSql(req.command, ctx);
    if (sqlRes.decision !== 'allow') return sqlRes;

    return checkShell(req.command, ctx);
  }

  // 3. Read / Write file tools
  const mode = req.category === 'write' ? 'write' : 'read';
  for (const target of req.paths) {
    const pathRes = checkPath(target, { ...ctx, mode });
    if (pathRes.decision !== 'allow') return pathRes;

    const selfRes = checkSelfProtection(
      { path: target, contents: req.contents, mode },
      ctx
    );
    if (selfRes.decision !== 'allow') return selfRes;

    if (mode === 'write') {
      // Allow writing proposal files in docs/plans/*.json
      const rel = (pathRes.relativeToProject ?? '').replaceAll('\\', '/');
      const proposalsDir = (policy.plans?.proposalsDir ?? 'docs/plans').replaceAll('\\', '/').replace(/\/+$/, '');
      const isProposal = rel.startsWith(`${proposalsDir}/`) && rel.endsWith('.json');
      if (!isProposal) {
        const approval = isFileApproved(projectRoot, policy, rel);
        if (!approval.approved) {
          return {
            decision: 'force_ask',
            ruleId: 'plan.not_approved',
            reason: `Approval required: "${rel}" is not in an unexpired approved plan.`
          };
        }
      }
    }
  }

  // If read tool had no path args (e.g. list_dir with default), still check if paths were expected
  if (mode === 'read' && req.paths.length === 0) {
    return {
      decision: 'force_ask',
      ruleId: 'tool.read_no_path',
      reason: 'Approval required: read tool invoked without a verifiable target path.'
    };
  }

  return {
    decision: 'allow',
    ruleId: `${req.category}.allow`,
    reason: 'Allowed by policy.'
  };
}

/**
 * Evaluates raw stdin string in fail-closed mode.
 * Guaranteed to never throw and to always emit one valid JSON object in Antigravity mode.
 * @param {string} rawStdin
 * @param {{ mode?: 'antigravity' | 'generic', _testInjectThrow?: boolean }} [opts]
 */
export function evaluateRawStdin(rawStdin, opts = {}) {
  const mode = opts.mode ?? 'antigravity';
  try {
    if (opts._testInjectThrow) {
      throw new Error('Injected test exception');
    }

    if (typeof rawStdin !== 'string' || rawStdin.trim().length === 0) {
      return formatOutput('deny', FAIL_CLOSED_REASON, mode);
    }

    if (Buffer.byteLength(rawStdin, 'utf8') > MAX_STDIN_BYTES) {
      return formatOutput('deny', FAIL_CLOSED_REASON, mode);
    }

    let payload;
    try {
      payload = JSON.parse(rawStdin);
    } catch {
      return formatOutput('deny', FAIL_CLOSED_REASON, mode);
    }

    const norm = normalizePayload(payload);
    if (!norm.ok || !norm.projectRoot) {
      return formatOutput('deny', FAIL_CLOSED_REASON, mode);
    }

    const policyRes = loadPolicy(norm.projectRoot);
    if (!policyRes.ok) {
      writeAuditEntry(norm.projectRoot, null, {
        tool: norm.toolName,
        decision: 'deny',
        tier: 'never',
        ruleId: 'policy.invalid',
        reason: policyRes.error
      });
      return formatOutput('deny', FAIL_CLOSED_REASON, mode);
    }

    const { policy, projectRoot } = policyRes;
    let result = evaluateNormalized(norm, policy, projectRoot);

    const maxDenials = policy.loopBreaker?.maxIdenticalDenials ?? 3;
    const loopRes = recordAndCheckLoop(projectRoot, norm, result.decision, maxDenials);
    if (loopRes.tripped) {
      result = {
        decision: 'deny',
        ruleId: 'loop_breaker.tripped',
        reason: `Blocked (${loopRes.count} identical denials): STOP and report to the human.`
      };
    }

    const safeReason = redactSecrets(result.reason, policy);
    writeAuditEntry(projectRoot, policy, {
      tool: norm.toolName,
      decision: result.decision,
      tier: decisionToTier(result.decision),
      ruleId: result.ruleId,
      reason: safeReason
    });

    return formatOutput(result.decision, safeReason, mode);
  } catch {
    return formatOutput('deny', FAIL_CLOSED_REASON, mode);
  }
}
