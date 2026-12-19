import fs from 'node:fs';
import path from 'node:path';

const TOP_LEVEL_KEYS = new Set([
  'version',
  'writeRoots',
  'readRoots',
  'protectedPaths',
  'sensitiveConfigPaths',
  'secretRules',
  'shell',
  'sql',
  'loopBreaker',
  'plans'
]);

const SECRET_KEYS = new Set(['blockedFiles', 'allowedFiles', 'valuePatterns']);
const SHELL_KEYS = new Set([
  'allowlistCommands',
  'allowlistScripts',
  'askCommands',
  'neverCommands'
]);
const SQL_KEYS = new Set(['localHosts']);
const LOOP_KEYS = new Set(['maxIdenticalDenials']);
const PLAN_KEYS = new Set(['proposalsDir', 'approvalsDir', 'defaultTtlMinutes']);

function isPlainObject(val) {
  return val !== null && typeof val === 'object' && !Array.isArray(val);
}

function isStringArray(val) {
  return Array.isArray(val) && val.every((item) => typeof item === 'string' && item.length > 0);
}

function checkAllowedKeys(obj, allowed, label) {
  for (const key of Object.keys(obj)) {
    if (!allowed.has(key)) {
      return `Unknown ${label} key: ${key}`;
    }
  }
  return null;
}

/**
 * Strictly validates a parsed policy object. Rejects unknown keys or missing required sections.
 * @param {unknown} raw
 * @returns {{ ok: true, policy: object } | { ok: false, error: string }}
 */
export function validatePolicy(raw) {
  if (!isPlainObject(raw)) {
    return { ok: false, error: 'Policy must be a JSON object' };
  }

  const topErr = checkAllowedKeys(raw, TOP_LEVEL_KEYS, 'policy');
  if (topErr) return { ok: false, error: topErr };

  if (raw.version !== 1) {
    return { ok: false, error: 'Policy version must be 1' };
  }

  for (const reqKey of TOP_LEVEL_KEYS) {
    if (!(reqKey in raw)) {
      return { ok: false, error: `Missing required policy key: ${reqKey}` };
    }
  }

  if (!isStringArray(raw.writeRoots) || !isStringArray(raw.readRoots)) {
    return { ok: false, error: 'writeRoots and readRoots must be non-empty string arrays' };
  }
  if (!isStringArray(raw.protectedPaths) || !isStringArray(raw.sensitiveConfigPaths)) {
    return { ok: false, error: 'protectedPaths and sensitiveConfigPaths must be string arrays' };
  }

  if (!isPlainObject(raw.secretRules)) {
    return { ok: false, error: 'secretRules must be an object' };
  }
  const secErr = checkAllowedKeys(raw.secretRules, SECRET_KEYS, 'secretRules');
  if (secErr) return { ok: false, error: secErr };
  if (
    !isStringArray(raw.secretRules.blockedFiles) ||
    !isStringArray(raw.secretRules.allowedFiles) ||
    !isStringArray(raw.secretRules.valuePatterns)
  ) {
    return { ok: false, error: 'secretRules fields must be string arrays' };
  }
  for (const pat of raw.secretRules.valuePatterns) {
    try {
      new RegExp(pat);
    } catch {
      return { ok: false, error: `Invalid secret regex pattern: ${pat}` };
    }
  }

  if (!isPlainObject(raw.shell)) {
    return { ok: false, error: 'shell must be an object' };
  }
  const shErr = checkAllowedKeys(raw.shell, SHELL_KEYS, 'shell');
  if (shErr) return { ok: false, error: shErr };
  if (
    !isStringArray(raw.shell.allowlistCommands) ||
    !isStringArray(raw.shell.allowlistScripts) ||
    !isStringArray(raw.shell.askCommands) ||
    !isStringArray(raw.shell.neverCommands)
  ) {
    return { ok: false, error: 'shell fields must be string arrays' };
  }

  if (!isPlainObject(raw.sql)) {
    return { ok: false, error: 'sql must be an object' };
  }
  const sqlErr = checkAllowedKeys(raw.sql, SQL_KEYS, 'sql');
  if (sqlErr) return { ok: false, error: sqlErr };
  if (!isStringArray(raw.sql.localHosts)) {
    return { ok: false, error: 'sql.localHosts must be a string array' };
  }

  if (!isPlainObject(raw.loopBreaker)) {
    return { ok: false, error: 'loopBreaker must be an object' };
  }
  const lbErr = checkAllowedKeys(raw.loopBreaker, LOOP_KEYS, 'loopBreaker');
  if (lbErr) return { ok: false, error: lbErr };
  if (
    typeof raw.loopBreaker.maxIdenticalDenials !== 'number' ||
    !Number.isInteger(raw.loopBreaker.maxIdenticalDenials) ||
    raw.loopBreaker.maxIdenticalDenials < 1
  ) {
    return { ok: false, error: 'loopBreaker.maxIdenticalDenials must be an integer >= 1' };
  }

  if (!isPlainObject(raw.plans)) {
    return { ok: false, error: 'plans must be an object' };
  }
  const plErr = checkAllowedKeys(raw.plans, PLAN_KEYS, 'plans');
  if (plErr) return { ok: false, error: plErr };
  if (
    typeof raw.plans.proposalsDir !== 'string' ||
    !raw.plans.proposalsDir ||
    typeof raw.plans.approvalsDir !== 'string' ||
    !raw.plans.approvalsDir ||
    typeof raw.plans.defaultTtlMinutes !== 'number' ||
    raw.plans.defaultTtlMinutes <= 0
  ) {
    return { ok: false, error: 'plans fields are invalid' };
  }

  return { ok: true, policy: raw };
}

/**
 * Loads and validates <projectRoot>/.guardrails/policy.json.
 * Never resolves policy relative to the guardrails toolkit itself.
 * @param {string} projectRoot
 * @returns {{ ok: true, policy: object, projectRoot: string, policyPath: string } | { ok: false, error: string }}
 */
export function loadPolicy(projectRoot) {
  if (!projectRoot || typeof projectRoot !== 'string') {
    return { ok: false, error: 'Project root is required to load policy' };
  }
  const resolvedRoot = path.resolve(projectRoot);
  const policyPath = path.join(resolvedRoot, '.guardrails', 'policy.json');

  let rawText;
  try {
    rawText = fs.readFileSync(policyPath, 'utf8');
  } catch (err) {
    return { ok: false, error: `Cannot read policy at ${policyPath}: ${err.code || err.message}` };
  }

  let parsed;
  try {
    parsed = JSON.parse(rawText);
  } catch {
    return { ok: false, error: `Invalid JSON in policy at ${policyPath}` };
  }

  const validated = validatePolicy(parsed);
  if (!validated.ok) {
    return validated;
  }

  return {
    ok: true,
    policy: validated.policy,
    projectRoot: resolvedRoot,
    policyPath
  };
}
