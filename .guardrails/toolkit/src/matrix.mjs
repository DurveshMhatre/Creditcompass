import fs from 'node:fs';

const TOP_KEYS = new Set(['version', 'agents']);
const AGENT_KEYS = new Set([
  'id',
  'tier',
  'rulesTarget',
  'rulesFormat',
  'hookConfigFile',
  'hookEvents',
  'hookInputShape',
  'hookOutputContract',
  'blockMechanism',
  'configSyntaxVersion',
  'sourceUrl',
  'verifiedOn',
  'status',
  'enforcement'
]);

const VALID_TIERS = new Set(['A', 'B', 'C']);
const VALID_FORMATS = new Set(['plain md', 'mdc frontmatter', 'pointer file']);
const VALID_STATUS = new Set(['VERIFIED', 'UNVERIFIED', 'PARKED']);
const VALID_ENFORCEMENT = new Set(['ENFORCED', 'ADVISORY']);

/**
 * Strictly validates agents/matrix.json. Rejects unknown keys and ENFORCED without VERIFIED.
 * @param {unknown} raw
 */
export function validateMatrix(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return { ok: false, error: 'Matrix must be a JSON object' };
  }
  for (const k of Object.keys(raw)) {
    if (!TOP_KEYS.has(k)) return { ok: false, error: `Unknown matrix key: ${k}` };
  }
  if (raw.version !== 1) return { ok: false, error: 'Matrix version must be 1' };
  if (!Array.isArray(raw.agents) || raw.agents.length === 0) {
    return { ok: false, error: 'Matrix agents must be a non-empty array' };
  }

  const seenIds = new Set();
  for (const agent of raw.agents) {
    if (!agent || typeof agent !== 'object' || Array.isArray(agent)) {
      return { ok: false, error: 'Agent entry must be an object' };
    }
    for (const k of Object.keys(agent)) {
      if (!AGENT_KEYS.has(k)) return { ok: false, error: `Unknown agent key "${k}" in ${agent.id ?? 'unknown'}` };
    }
    for (const req of AGENT_KEYS) {
      if (!(req in agent)) return { ok: false, error: `Missing required key "${req}" in ${agent.id ?? 'unknown'}` };
    }
    if (typeof agent.id !== 'string' || !agent.id) return { ok: false, error: 'Agent id must be a non-empty string' };
    if (seenIds.has(agent.id)) return { ok: false, error: `Duplicate agent id: ${agent.id}` };
    seenIds.add(agent.id);

    if (!VALID_TIERS.has(agent.tier)) return { ok: false, error: `Invalid tier in ${agent.id}` };
    if (!VALID_FORMATS.has(agent.rulesFormat)) return { ok: false, error: `Invalid rulesFormat in ${agent.id}` };
    if (!VALID_STATUS.has(agent.status)) return { ok: false, error: `Invalid status in ${agent.id}` };
    if (!VALID_ENFORCEMENT.has(agent.enforcement)) return { ok: false, error: `Invalid enforcement in ${agent.id}` };
    if (!Array.isArray(agent.hookEvents)) return { ok: false, error: `hookEvents must be an array in ${agent.id}` };

    if (agent.enforcement === 'ENFORCED' && agent.status !== 'VERIFIED') {
      return {
        ok: false,
        error: `Invariant violation: ${agent.id} claims ENFORCED without status VERIFIED`
      };
    }
  }

  return { ok: true, matrix: raw };
}

export function loadMatrix(matrixPath) {
  let raw;
  try {
    raw = JSON.parse(fs.readFileSync(matrixPath, 'utf8'));
  } catch (err) {
    return { ok: false, error: `Failed to load matrix at ${matrixPath}: ${err.message}` };
  }
  return validateMatrix(raw);
}
