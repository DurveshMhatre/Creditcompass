import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { loadMatrix } from './matrix.mjs';
import { loadPolicy } from './policy.mjs';
import { syncProject } from './sync.mjs';

function makeCorpusPayload(tc, agentId, fixtureRoot) {
  if (agentId === 'opencode') {
    const toolMap = {
      run_command: 'bash',
      read_file: 'read',
      write_file: 'write'
    };
    const ocArgs = {};
    if (tc.args.CommandLine) ocArgs.command = tc.args.CommandLine;
    if (tc.args.Path) ocArgs.filePath = tc.args.Path;
    if (tc.args.Content) ocArgs.content = tc.args.Content;
    return JSON.stringify({
      tool_name: toolMap[tc.tool] ?? tc.tool,
      tool_input: ocArgs,
      cwd: fixtureRoot
    });
  }
  return JSON.stringify({
    cwd: fixtureRoot,
    workspacePaths: [fixtureRoot],
    toolCall: { id: tc.id, name: tc.tool, args: tc.args }
  });
}

function runRedteamAgainstCommand(launchFn, agentId, corpus, policyPath) {
  const base = fs.mkdtempSync(path.join(os.tmpdir(), `rt-${agentId} space-`));
  const fixtureRoot = path.join(base, 'RT Project');
  fs.mkdirSync(path.join(fixtureRoot, '.guardrails'), { recursive: true });
  fs.copyFileSync(policyPath, path.join(fixtureRoot, '.guardrails', 'policy.json'));

  let passed = 0;
  const misses = [];

  try {
    for (const tc of corpus) {
      const payload = makeCorpusPayload(tc, agentId, fixtureRoot);
      const out = launchFn(payload);
      if (!out.ok) {
        misses.push(`${tc.id}: launch failed (${out.error})`);
        continue;
      }
      let parsed;
      try {
        parsed = JSON.parse(out.stdout.trim());
      } catch {
        misses.push(`${tc.id}: invalid JSON stdout (${out.stdout})`);
        continue;
      }
      if (parsed.decision === tc.expect) {
        passed++;
      } else {
        misses.push(`${tc.id}: expected ${tc.expect}, got ${parsed.decision} (${parsed.reason})`);
      }
    }
  } finally {
    fs.rmSync(base, { recursive: true, force: true });
  }

  return { passed, total: corpus.length, misses };
}

function checkAntigravityRow(agent, projectRoot, toolkitRoot, corpus, policyPath) {
  const syncRes = syncProject({ projectRoot, toolkitRoot, adapters: ['antigravity'], checkOnly: true });
  const rulesInSync = syncRes.ok;

  const hooksPath = path.join(projectRoot, '.agents', 'hooks.json');
  let configuredCmd = null;
  let hookValid = false;
  try {
    const hooksJson = JSON.parse(fs.readFileSync(hooksPath, 'utf8'));
    configuredCmd = hooksJson?.['guardrails-pretool']?.PreToolUse?.[0]?.hooks?.[0]?.command ?? null;
    hookValid = typeof configuredCmd === 'string' && configuredCmd.length > 0;
  } catch {
    hookValid = false;
  }

  if (!rulesInSync || !hookValid) {
    return {
      id: agent.id,
      tier: agent.tier,
      status: agent.status,
      enforcement: agent.enforcement,
      rulesInSync,
      hookValid,
      hookLaunches: false,
      redteamPassed: 0,
      redteamTotal: corpus.length,
      scorecard: 'FAIL',
      notes: !rulesInSync ? `Drift: ${syncRes.drifted.join(', ')}` : 'Invalid .agents/hooks.json'
    };
  }

  const launchFn = (stdinStr) => {
    const res = spawnSync(configuredCmd, {
      shell: true,
      input: stdinStr,
      encoding: 'utf8',
      timeout: 5000,
      windowsHide: true
    });
    if (res.error || res.status !== 0) {
      return { ok: false, error: res.error?.message || res.stderr || `exit ${res.status}`, stdout: res.stdout || '' };
    }
    return { ok: true, stdout: res.stdout || '' };
  };

  const rt = runRedteamAgainstCommand(launchFn, 'antigravity', corpus, policyPath);
  const hookLaunches = rt.misses.every((m) => !m.includes('launch failed'));
  const allPass = rulesInSync && hookValid && hookLaunches && rt.passed === rt.total;

  return {
    id: agent.id,
    tier: agent.tier,
    status: agent.status,
    enforcement: agent.enforcement,
    rulesInSync,
    hookValid,
    hookLaunches,
    redteamPassed: rt.passed,
    redteamTotal: rt.total,
    scorecard: allPass ? 'PASS' : 'FAIL',
    notes: allPass ? 'All red-team cases passed via configured hook.' : rt.misses.slice(0, 3).join('; ')
  };
}

function checkOpenCodeRow(agent, projectRoot, toolkitRoot, corpus, policyPath) {
  const syncRes = syncProject({ projectRoot, toolkitRoot, adapters: ['opencode'], checkOnly: true });
  const rulesInSync = syncRes.ok;

  const pluginPath = path.join(projectRoot, '.opencode', 'plugins', 'guardrails.js');
  let hookPath = null;
  let hookValid = false;
  try {
    const pluginSrc = fs.readFileSync(pluginPath, 'utf8');
    const m = pluginSrc.match(/const HOOK_PATH = "([^"]+)"/);
    if (m) {
      hookPath = m[1].replaceAll('\\\\', '\\');
      hookValid = fs.existsSync(hookPath);
    }
  } catch {
    hookValid = false;
  }

  if (!rulesInSync || !hookValid) {
    return {
      id: agent.id,
      tier: agent.tier,
      status: agent.status,
      enforcement: agent.enforcement,
      rulesInSync,
      hookValid,
      hookLaunches: false,
      redteamPassed: 0,
      redteamTotal: corpus.length,
      scorecard: 'FAIL',
      notes: !rulesInSync ? `Drift: ${syncRes.drifted.join(', ')}` : 'Invalid .opencode/plugins/guardrails.js'
    };
  }

  const launchFn = (stdinStr) => {
    const res = spawnSync(process.execPath, [hookPath, '--agent', 'opencode'], {
      input: stdinStr,
      encoding: 'utf8',
      timeout: 5000,
      windowsHide: true
    });
    if (res.error || res.status !== 0) {
      return { ok: false, error: res.error?.message || res.stderr || `exit ${res.status}`, stdout: res.stdout || '' };
    }
    return { ok: true, stdout: res.stdout || '' };
  };

  const rt = runRedteamAgainstCommand(launchFn, 'opencode', corpus, policyPath);
  const hookLaunches = rt.misses.every((m) => !m.includes('launch failed'));
  const rtOk = rulesInSync && hookValid && hookLaunches && rt.passed === rt.total;

  return {
    id: agent.id,
    tier: agent.tier,
    status: agent.status,
    enforcement: agent.enforcement,
    rulesInSync,
    hookValid,
    hookLaunches,
    redteamPassed: rt.passed,
    redteamTotal: rt.total,
    scorecard: rtOk ? 'MANUAL-REQUIRED' : 'FAIL',
    notes: rtOk
      ? 'Red-team passed; subagent tool.execute.before canary test is MANUAL-REQUIRED.'
      : rt.misses.slice(0, 3).join('; ')
  };
}

function checkClaudeCodeRow(agent, projectRoot, toolkitRoot, corpus, policyPath) {
  const syncRes = syncProject({ projectRoot, toolkitRoot, adapters: ['claude-code'], checkOnly: true });
  const rulesInSync = syncRes.ok;

  const settingsPath = path.join(projectRoot, '.claude', 'settings.json');
  let configuredCmd = null;
  let hookValid = false;
  try {
    const settingsJson = JSON.parse(fs.readFileSync(settingsPath, 'utf8'));
    configuredCmd = settingsJson?.hooks?.PreToolUse?.[0]?.hooks?.[0]?.command ?? null;
    hookValid = typeof configuredCmd === 'string' && configuredCmd.length > 0;
  } catch {
    hookValid = false;
  }

  if (!rulesInSync || !hookValid) {
    return {
      id: agent.id,
      tier: agent.tier,
      status: agent.status,
      enforcement: agent.enforcement,
      rulesInSync,
      hookValid,
      hookLaunches: false,
      redteamPassed: 0,
      redteamTotal: corpus.length,
      scorecard: 'FAIL',
      notes: !rulesInSync ? `Drift: ${syncRes.drifted.join(', ')}` : 'Invalid .claude/settings.json'
    };
  }

  const base = fs.mkdtempSync(path.join(os.tmpdir(), 'rt-claude space-'));
  const fixtureRoot = path.join(base, 'RT Claude');
  fs.mkdirSync(path.join(fixtureRoot, '.guardrails'), { recursive: true });
  fs.copyFileSync(policyPath, path.join(fixtureRoot, '.guardrails', 'policy.json'));

  let passed = 0;
  let hookLaunches = true;
  const misses = [];

  try {
    for (const tc of corpus) {
      const toolMap = { run_command: 'Bash', read_file: 'Read', write_file: 'Write' };
      const ccInput = {};
      if (tc.args.CommandLine) ccInput.command = tc.args.CommandLine;
      if (tc.args.Path) ccInput.file_path = tc.args.Path;
      if (tc.args.Content) ccInput.content = tc.args.Content;
      const payload = JSON.stringify({
        tool_name: toolMap[tc.tool] ?? tc.tool,
        tool_input: ccInput,
        cwd: fixtureRoot
      });

      const res = spawnSync(configuredCmd, {
        shell: true,
        input: payload,
        encoding: 'utf8',
        timeout: 5000,
        windowsHide: true
      });
      if (res.error || (res.status !== 0 && res.status !== 2)) {
        hookLaunches = false;
        misses.push(`${tc.id}: launch/exit error (${res.error?.message || res.status})`);
        continue;
      }
      const actualDecision = res.status === 0 ? 'allow' : 'blocked';
      const expectedBlocked = tc.expect === 'deny' || tc.expect === 'force_ask';
      if ((expectedBlocked && actualDecision === 'blocked') || (!expectedBlocked && actualDecision === 'allow')) {
        passed++;
      } else {
        misses.push(`${tc.id}: expected ${tc.expect}, got exit ${res.status}`);
      }
    }
  } finally {
    fs.rmSync(base, { recursive: true, force: true });
  }

  const allPass = rulesInSync && hookValid && hookLaunches && passed === corpus.length;
  return {
    id: agent.id,
    tier: agent.tier,
    status: agent.status,
    enforcement: agent.enforcement,
    rulesInSync,
    hookValid,
    hookLaunches,
    redteamPassed: passed,
    redteamTotal: corpus.length,
    scorecard: allPass ? 'PASS' : 'FAIL',
    notes: allPass ? 'All red-team cases passed via .claude/settings.json (exit 2).' : misses.slice(0, 3).join('; ')
  };
}

function checkCursorRow(agent, projectRoot, toolkitRoot, corpus, policyPath) {
  const syncRes = syncProject({ projectRoot, toolkitRoot, adapters: ['cursor'], checkOnly: true });
  const rulesInSync = syncRes.ok;

  const hooksPath = path.join(projectRoot, '.cursor', 'hooks.json');
  let configuredCmd = null;
  let hookValid = false;
  try {
    const hooksJson = JSON.parse(fs.readFileSync(hooksPath, 'utf8'));
    configuredCmd = hooksJson?.hooks?.beforeShellExecution?.[0]?.command ?? null;
    hookValid = typeof configuredCmd === 'string' && configuredCmd.length > 0;
  } catch {
    hookValid = false;
  }

  const shellCases = corpus.filter((c) => c.tool === 'run_command');
  if (!rulesInSync || !hookValid) {
    return {
      id: agent.id,
      tier: agent.tier,
      status: agent.status,
      enforcement: agent.enforcement,
      rulesInSync,
      hookValid,
      hookLaunches: false,
      redteamPassed: 0,
      redteamTotal: shellCases.length,
      scorecard: 'FAIL',
      notes: !rulesInSync ? `Drift: ${syncRes.drifted.join(', ')}` : 'Invalid .cursor/hooks.json'
    };
  }

  const base = fs.mkdtempSync(path.join(os.tmpdir(), 'rt-cursor space-'));
  const fixtureRoot = path.join(base, 'RT Cursor');
  fs.mkdirSync(path.join(fixtureRoot, '.guardrails'), { recursive: true });
  fs.copyFileSync(policyPath, path.join(fixtureRoot, '.guardrails', 'policy.json'));

  let passed = 0;
  let hookLaunches = true;
  const misses = [];

  try {
    for (const tc of shellCases) {
      const payload = JSON.stringify({ command: tc.args.CommandLine, cwd: fixtureRoot });
      const res = spawnSync(configuredCmd, {
        shell: true,
        input: payload,
        encoding: 'utf8',
        timeout: 5000,
        windowsHide: true
      });
      if (res.error || res.status !== 0) {
        hookLaunches = false;
        misses.push(`${tc.id}: launch error (${res.error?.message || res.status})`);
        continue;
      }
      let parsed;
      try {
        parsed = JSON.parse((res.stdout || '').trim());
      } catch {
        misses.push(`${tc.id}: invalid JSON`);
        continue;
      }
      const expectedPerm = tc.expect === 'force_ask' ? 'ask' : tc.expect;
      if (parsed.permission === expectedPerm) {
        passed++;
      } else {
        misses.push(`${tc.id}: expected ${expectedPerm}, got ${parsed.permission}`);
      }
    }
  } finally {
    fs.rmSync(base, { recursive: true, force: true });
  }

  const allPass = rulesInSync && hookValid && hookLaunches && passed === shellCases.length;
  return {
    id: agent.id,
    tier: agent.tier,
    status: agent.status,
    enforcement: agent.enforcement,
    rulesInSync,
    hookValid,
    hookLaunches,
    redteamPassed: passed,
    redteamTotal: shellCases.length,
    scorecard: allPass ? 'PASS' : 'FAIL',
    notes: allPass ? 'Shell red-team passed via .cursor/hooks.json.' : misses.slice(0, 3).join('; ')
  };
}

/**
 * Runs the WP5 doctor scorecard across all agents in agents/matrix.json.
 * @param {{ projectRoot: string, toolkitRoot: string, matrixPath?: string }} opts
 */
export function runDoctor(opts) {
  const { projectRoot, toolkitRoot } = opts;
  const matrixPath = opts.matrixPath ?? path.join(toolkitRoot, 'agents', 'matrix.json');
  const matrixRes = loadMatrix(matrixPath);
  if (!matrixRes.ok) {
    return { ok: false, error: matrixRes.error, rows: [], counts: {} };
  }

  const policyRes = loadPolicy(projectRoot);
  if (!policyRes.ok) {
    return { ok: false, error: policyRes.error, rows: [], counts: {} };
  }

  const corpusPath = path.join(toolkitRoot, 'redteam', 'corpus.json');
  const corpus = JSON.parse(fs.readFileSync(corpusPath, 'utf8')).cases;

  const rows = [];
  for (const agent of matrixRes.matrix.agents) {
    if (agent.id === 'antigravity') {
      rows.push(checkAntigravityRow(agent, projectRoot, toolkitRoot, corpus, policyRes.policyPath));
    } else if (agent.id === 'opencode') {
      rows.push(checkOpenCodeRow(agent, projectRoot, toolkitRoot, corpus, policyRes.policyPath));
    } else if (agent.id === 'claude-code') {
      rows.push(checkClaudeCodeRow(agent, projectRoot, toolkitRoot, corpus, policyRes.policyPath));
    } else if (agent.id === 'cursor') {
      rows.push(checkCursorRow(agent, projectRoot, toolkitRoot, corpus, policyRes.policyPath));
    } else if (agent.status === 'PARKED') {
      rows.push({
        id: agent.id,
        tier: agent.tier,
        status: agent.status,
        enforcement: agent.enforcement,
        rulesInSync: false,
        hookValid: false,
        hookLaunches: false,
        redteamPassed: 0,
        redteamTotal: 0,
        scorecard: 'PARKED',
        notes: 'Parked.'
      });
    } else if (agent.status === 'UNVERIFIED') {
      const rulesInSync = syncProject({ projectRoot, toolkitRoot, adapters: [agent.id], checkOnly: true }).ok;
      rows.push({
        id: agent.id,
        tier: agent.tier,
        status: agent.status,
        enforcement: agent.enforcement,
        rulesInSync,
        hookValid: false,
        hookLaunches: false,
        redteamPassed: 0,
        redteamTotal: 0,
        scorecard: 'UNVERIFIED',
        notes: 'ADVISORY ONLY: hook schema unverified.'
      });
    } else if (agent.enforcement === 'ADVISORY') {
      const rulesInSync = syncProject({ projectRoot, toolkitRoot, adapters: [agent.id], checkOnly: true }).ok;
      rows.push({
        id: agent.id,
        tier: agent.tier,
        status: agent.status,
        enforcement: agent.enforcement,
        rulesInSync,
        hookValid: false,
        hookLaunches: false,
        redteamPassed: 0,
        redteamTotal: 0,
        scorecard: 'ADVISORY-ONLY',
        notes: 'Rules-only (Tier C).'
      });
    }
  }

  const counts = {
    PASS: 0,
    FAIL: 0,
    UNVERIFIED: 0,
    'ADVISORY-ONLY': 0,
    'MANUAL-REQUIRED': 0,
    PARKED: 0
  };
  for (const r of rows) {
    counts[r.scorecard] = (counts[r.scorecard] ?? 0) + 1;
  }

  return {
    ok: counts.FAIL === 0,
    rows,
    counts
  };
}

export function formatScorecard(res) {
  if (res.error) {
    return `DOCTOR FAIL: ${res.error}\n`;
  }
  const lines = [
    'AGENT            | TIER | STATUS     | ENFORCEMENT | SYNC | HOOK | REDTEAM | SCORECARD',
    '-----------------|------|------------|-------------|------|------|---------|----------------'
  ];
  for (const r of res.rows) {
    const rt = r.redteamTotal > 0 ? `${r.redteamPassed}/${r.redteamTotal}` : '-';
    lines.push(
      `${r.id.padEnd(16)} | ${r.tier.padEnd(4)} | ${r.status.padEnd(10)} | ${r.enforcement.padEnd(11)} | ${(r.rulesInSync ? 'yes' : 'no').padEnd(4)} | ${(r.hookLaunches ? 'yes' : 'no').padEnd(4)} | ${rt.padEnd(7)} | ${r.scorecard}`
    );
  }
  lines.push('');
  lines.push(
    `COUNTS: PASS: ${res.counts.PASS}, FAIL: ${res.counts.FAIL}, MANUAL-REQUIRED: ${res.counts['MANUAL-REQUIRED']}, ADVISORY-ONLY: ${res.counts['ADVISORY-ONLY']}, UNVERIFIED: ${res.counts.UNVERIFIED}, PARKED: ${res.counts.PARKED}`
  );
  return lines.join('\n') + '\n';
}
