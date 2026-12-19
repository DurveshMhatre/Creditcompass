import path from 'node:path';
import { hardenAndResolvePath, isPathInside, realpathDeepest } from './path.mjs';

function globToRegex(glob) {
  const escaped = glob
    .replace(/[.+^${}()|[\]\\]/g, '\\$&')
    .replace(/\*/g, '.*')
    .replace(/\?/g, '.');
  return new RegExp(`^${escaped}$`, 'i');
}

/**
 * Checks whether a write targets protected guardrail/hook/CI files (DENY)
 * or sensitive build/package configs (force_ask even inside an approved plan).
 * @param {{ path: string, contents?: string[], mode: 'read' | 'write' }} input
 * @param {{ projectRoot: string, cwd?: string, policy: object }} ctx
 */
export function checkSelfProtection(input, ctx) {
  if (input.mode === 'read') {
    return {
      decision: 'allow',
      ruleId: 'self_protection.read_allowed',
      reason: 'Read access to config/guardrail files is allowed.'
    };
  }

  const baseDir = ctx.cwd || ctx.projectRoot;
  const hardened = hardenAndResolvePath(input.path, baseDir);
  if (!hardened.ok) {
    return {
      decision: hardened.decision,
      ruleId: hardened.ruleId,
      reason: hardened.reason
    };
  }

  const resolvedRoot = realpathDeepest(ctx.projectRoot);
  const protectedList = ctx.policy.protectedPaths ?? [];

  for (const prot of protectedList) {
    const absProt = realpathDeepest(path.resolve(resolvedRoot, prot));
    if (isPathInside(hardened.resolved, absProt)) {
      return {
        decision: 'deny',
        ruleId: 'self_protection.protected_path',
        reason: `Blocked: "${prot}" is self-protected (Never tier). Ask the human to edit it.`
      };
    }
  }

  // A6 / WP4: Edits to rules/**, package.json "scripts", lockfiles, tsconfig and eslint config are ASK even inside an approved plan.
  const rel = path.relative(resolvedRoot, hardened.resolved).replaceAll('\\', '/');
  const relLower = rel.toLowerCase();
  if (relLower === 'rules' || relLower.startsWith('rules/')) {
    return {
      decision: 'force_ask',
      ruleId: 'self_protection.rules_source',
      reason: 'Approval required: editing rules/ source requires human confirmation (agents should propose in docs/plans/).'
    };
  }
  const base = path.posix.basename(rel).toLowerCase();

  for (const pat of ctx.policy.sensitiveConfigPaths ?? []) {
    const rx = globToRegex(pat);
    if (rx.test(base) || rx.test(rel)) {
      return {
        decision: 'force_ask',
        ruleId: 'self_protection.sensitive_config',
        reason: `Approval required: editing sensitive config "${base}" requires human confirmation.`
      };
    }
  }

  if (base === 'package.json') {
    const joined = (input.contents ?? []).join('\n');
    if (/"scripts"\s*:/i.test(joined) || joined.length === 0) {
      return {
        decision: 'force_ask',
        ruleId: 'self_protection.package_scripts',
        reason: 'Approval required: editing package.json (or its scripts section) requires human confirmation.'
      };
    }
  }

  return {
    decision: 'allow',
    ruleId: 'self_protection.ok',
    reason: 'Path is not self-protected.'
  };
}
