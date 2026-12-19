import fs from 'node:fs';
import path from 'node:path';

/**
 * Strips trailing dots and spaces from each path segment (Windows NTFS normalization).
 * @param {string} p
 */
function stripTrailingDotsAndSpaces(p) {
  return p
    .split(/[\\/]+/)
    .map((seg, idx) => {
      if (idx === 0 && /^[a-zA-Z]:$/.test(seg)) return seg;
      if (seg === '.' || seg === '..') return seg;
      return seg.replace(/[. ]+$/, '');
    })
    .join(path.sep);
}

/**
 * Resolves a path on disk using fs.realpathSync.native for the deepest existing ancestor,
 * then appends remaining non-existent segments. Handles 8.3 short names, junctions, symlinks,
 * and spaces in path names.
 * @param {string} absPath
 * @returns {string}
 */
export function realpathDeepest(absPath) {
  const normalized = path.resolve(absPath);
  if (fs.existsSync(normalized)) {
    return fs.realpathSync.native(normalized);
  }

  const remainder = [];
  let current = normalized;
  while (true) {
    const parent = path.dirname(current);
    if (parent === current) {
      return normalized;
    }
    remainder.unshift(path.basename(current));
    current = parent;
    if (fs.existsSync(current)) {
      const realAncestor = fs.realpathSync.native(current);
      return path.join(realAncestor, ...remainder);
    }
  }
}

/**
 * Normalizes a path for case-insensitive comparison on Windows (or drive-letter paths).
 * @param {string} p
 */
export function canonicalCompareKey(p) {
  const forward = p.replaceAll('\\', '/').replace(/\/+$/, '');
  if (process.platform === 'win32' || /^[a-zA-Z]:\//.test(forward)) {
    return forward.toLowerCase();
  }
  return forward;
}

/**
 * Checks whether `candidate` is equal to or inside `root`.
 * @param {string} candidate
 * @param {string} root
 */
export function isPathInside(candidate, root) {
  const c = canonicalCompareKey(candidate);
  const r = canonicalCompareKey(root);
  return c === r || c.startsWith(`${r}/`);
}

/**
 * Validates and resolves a raw path string with Windows hardening rules (A5).
 * @param {string} rawTarget
 * @param {string} baseDir
 * @returns {{ ok: true, resolved: string, relativeToBase: string } | { ok: false, decision: 'deny' | 'force_ask', reason: string, ruleId: string }}
 */
export function hardenAndResolvePath(rawTarget, baseDir) {
  if (typeof rawTarget !== 'string' || rawTarget.trim().length === 0) {
    return {
      ok: false,
      decision: 'deny',
      ruleId: 'path.empty',
      reason: 'Blocked: empty or non-string file path.'
    };
  }

  const trimmed = rawTarget.trim();

  // Reject UNC paths (\\server\share or //server/share) and Win32 device paths (\\?\ or \\.\)
  if (/^(\\\\|\/\/)/.test(trimmed)) {
    return {
      ok: false,
      decision: 'deny',
      ruleId: 'path.unc_or_device',
      reason: 'Blocked: UNC network paths and Win32 device namespaces are not allowed.'
    };
  }

  // Reject unexpanded environment variables or tilde
  if (/%[^%]+%/.test(trimmed) || /\$env:[A-Za-z_][A-Za-z0-9_]*/i.test(trimmed) || /^~([\\/]|$)/.test(trimmed)) {
    return {
      ok: false,
      decision: 'deny',
      ruleId: 'path.unexpanded_var',
      reason: 'Blocked: unexpanded environment variable or tilde in path.'
    };
  }

  // Reject drive-relative paths like C:foo.txt (colon at index 1 not followed by / or \)
  if (/^[a-zA-Z]:(?![\\/])/.test(trimmed)) {
    return {
      ok: false,
      decision: 'deny',
      ruleId: 'path.drive_relative',
      reason: 'Blocked: drive-relative Windows paths (e.g. C:foo) are not allowed.'
    };
  }

  // Reject Alternate Data Streams (any colon after optional drive prefix)
  const withoutDrive = /^[a-zA-Z]:[\\/]/.test(trimmed) ? trimmed.slice(2) : trimmed;
  if (withoutDrive.includes(':')) {
    return {
      ok: false,
      decision: 'deny',
      ruleId: 'path.ads',
      reason: 'Blocked: NTFS Alternate Data Streams (colon in path) are not allowed.'
    };
  }

  const cleaned = stripTrailingDotsAndSpaces(trimmed);
  const absCandidate = path.isAbsolute(cleaned)
    ? path.resolve(cleaned)
    : path.resolve(baseDir, cleaned);

  let resolved;
  try {
    resolved = realpathDeepest(absCandidate);
  } catch (err) {
    return {
      ok: false,
      decision: 'deny',
      ruleId: 'path.resolve_error',
      reason: `Blocked: unable to resolve path (${err.code || 'error'}).`
    };
  }

  const resolvedBase = realpathDeepest(baseDir);
  const relativeToBase = path.relative(resolvedBase, resolved).replaceAll('\\', '/');

  return { ok: true, resolved, resolvedBase, relativeToBase };
}

/**
 * Checks whether a path is allowed for read or write under policy roots.
 * @param {string} rawTarget
 * @param {{ projectRoot: string, cwd?: string, policy: { writeRoots: string[], readRoots: string[] }, mode: 'read' | 'write' }} ctx
 */
export function checkPath(rawTarget, ctx) {
  const baseDir = ctx.cwd || ctx.projectRoot;
  const hardened = hardenAndResolvePath(rawTarget, baseDir);
  if (!hardened.ok) {
    return {
      decision: hardened.decision,
      ruleId: hardened.ruleId,
      reason: hardened.reason
    };
  }

  const roots = ctx.mode === 'write' ? ctx.policy.writeRoots : ctx.policy.readRoots;
  const resolvedProjectRoot = realpathDeepest(ctx.projectRoot);

  for (const r of roots) {
    const absRoot = path.isAbsolute(r) ? r : path.resolve(resolvedProjectRoot, r);
    const resolvedRoot = realpathDeepest(absRoot);
    if (isPathInside(hardened.resolved, resolvedRoot)) {
      return {
        decision: 'allow',
        ruleId: 'path.within_root',
        reason: 'Path is within allowed root.',
        resolved: hardened.resolved,
        relativeToProject: path.relative(resolvedProjectRoot, hardened.resolved).replaceAll('\\', '/')
      };
    }
  }

  return {
    decision: 'deny',
    ruleId: 'path.outside_root',
    reason: `Blocked: path is outside allowed ${ctx.mode} roots.`
  };
}
