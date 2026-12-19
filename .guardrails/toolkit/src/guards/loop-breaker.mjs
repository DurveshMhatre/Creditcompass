import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

function fingerprintRequest(req) {
  const tool = req.toolName ?? 'unknown';
  const argsStr = JSON.stringify(req.rawArgs ?? {});
  const hash = crypto.createHash('sha256').update(argsStr).digest('hex').slice(0, 16);
  return `${tool}:${hash}`;
}

function readStateSafe(statePath) {
  try {
    const raw = fs.readFileSync(statePath, 'utf8');
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed === 'object' && parsed.counts && typeof parsed.counts === 'object') {
      return parsed;
    }
  } catch {
    // Missing or corrupt state = treat as empty, never crash (A8)
  }
  return { counts: {} };
}

function writeStateAtomic(statePath, state) {
  try {
    const dir = path.dirname(statePath);
    fs.mkdirSync(dir, { recursive: true });
    const tmp = `${statePath}.tmp.${process.pid}.${Date.now()}`;
    fs.writeFileSync(tmp, JSON.stringify(state, null, 2), 'utf8');
    fs.renameSync(tmp, statePath);
  } catch {
    // Best-effort persistence; never crash guard
  }
}

/**
 * Records a decision in .guardrails/state.json and checks if the loop breaker threshold is reached.
 * @param {string} projectRoot
 * @param {{ toolName: string, rawArgs?: object }} req
 * @param {'allow' | 'deny' | 'force_ask'} decision
 * @param {number} [maxIdenticalDenials=3]
 */
export function recordAndCheckLoop(projectRoot, req, decision, maxIdenticalDenials = 3) {
  const statePath = path.join(projectRoot, '.guardrails', 'state.json');
  const state = readStateSafe(statePath);
  const key = fingerprintRequest(req);

  if (decision === 'allow') {
    if (key in state.counts) {
      delete state.counts[key];
      writeStateAtomic(statePath, state);
    }
    return { tripped: false, count: 0, key };
  }

  if (decision === 'deny') {
    const nextCount = (Number(state.counts[key]) || 0) + 1;
    state.counts[key] = nextCount;
    writeStateAtomic(statePath, state);
    return {
      tripped: nextCount >= maxIdenticalDenials,
      count: nextCount,
      key
    };
  }

  return { tripped: false, count: Number(state.counts[key]) || 0, key };
}
