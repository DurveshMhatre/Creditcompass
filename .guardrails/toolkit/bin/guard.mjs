#!/usr/bin/env node
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import readline from 'node:readline/promises';
import { loadPolicy } from '../src/policy.mjs';
import { syncProject } from '../src/sync.mjs';
import { approvePlan } from '../src/plan-store.mjs';
import { runDoctor, formatScorecard } from '../src/doctor.mjs';

const toolkitRoot = path.resolve(import.meta.dirname, '..');
const projectRoot = process.cwd();
const [cmd, ...rest] = process.argv.slice(2);

function fail(msg) {
  process.stderr.write(`Error: ${msg}\n`);
  process.exit(1);
}

if (cmd === 'init') {
  const guardDir = path.join(projectRoot, '.guardrails');
  const policyDest = path.join(guardDir, 'policy.json');
  fs.mkdirSync(guardDir, { recursive: true });
  fs.mkdirSync(path.join(projectRoot, 'docs', 'plans'), { recursive: true });
  if (!fs.existsSync(policyDest)) {
    fs.copyFileSync(path.join(toolkitRoot, 'policy.default.json'), policyDest);
    process.stdout.write(`Initialized ${policyDest}\n`);
  } else {
    process.stdout.write(`Policy already exists at ${policyDest}\n`);
  }
  process.exit(0);
}

if (cmd === 'sync') {
  const checkOnly = rest.includes('--check');
  const res = syncProject({ projectRoot, toolkitRoot, checkOnly });
  if (!res.ok) {
    process.stderr.write(res.error ? `${res.error}\n` : `Drift detected:\n- ${res.drifted.join('\n- ')}\n`);
    process.exit(1);
  }
  process.stdout.write(checkOnly ? 'sync --check: OK (no drift)\n' : `Synced ${res.written.length} files.\n`);
  process.exit(0);
}

if (cmd === 'doctor') {
  const res = runDoctor({ projectRoot, toolkitRoot });
  if (rest.includes('--json')) {
    process.stdout.write(JSON.stringify(res, null, 2) + '\n');
  } else {
    process.stdout.write(formatScorecard(res));
  }
  process.exit(res.ok ? 0 : 1);
}

if (cmd === 'plan') {
  const [planId, intent, ...files] = rest;
  if (!planId || !intent || files.length === 0) {
    fail('Usage: guard plan <id> "<intent>" <file1> [file2 ...]');
  }
  const plansDir = path.join(projectRoot, 'docs', 'plans');
  fs.mkdirSync(plansDir, { recursive: true });
  const proposalPath = path.join(plansDir, `${planId}.json`);
  const content = JSON.stringify({ id: planId, intent, files }, null, 2) + '\n';
  fs.writeFileSync(proposalPath, content, 'utf8');
  const sha = crypto.createHash('sha256').update(content).digest('hex');
  process.stdout.write(`Created proposal ${proposalPath} (sha256: ${sha.slice(0, 8)}...)\n`);
  process.exit(0);
}

if (cmd === 'approve') {
  const [planId] = rest;
  if (!planId) fail('Usage: guard approve <id>');
  if (!process.stdin.isTTY || !process.stdout.isTTY) {
    fail('Refused: guard approve requires an interactive TTY on stdin and stdout.');
  }
  const policyRes = loadPolicy(projectRoot);
  if (!policyRes.ok) fail(policyRes.error);

  const proposalPath = path.join(projectRoot, policyRes.policy.plans?.proposalsDir ?? 'docs/plans', `${planId}.json`);
  if (!fs.existsSync(proposalPath)) fail(`Proposal not found: ${proposalPath}`);
  const bytes = fs.readFileSync(proposalPath);
  const sha = crypto.createHash('sha256').update(bytes).digest('hex');

  process.stdout.write(`Proposal ${planId} sha256: ${sha}\n`);
  const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
  const answer = await rl.question('Type the first 8 characters of the sha256 to approve: ');
  rl.close();

  const res = approvePlan({
    projectRoot,
    policy: policyRes.policy,
    planId,
    confirmPrefix: answer.trim(),
    isTTY: true
  });
  if (!res.ok) fail(res.error);
  process.stdout.write(`Approved ${planId} -> ${res.approvalPath}\n`);
  process.exit(0);
}

if (cmd === 'audit') {
  const auditPath = path.join(projectRoot, '.guardrails', 'audit.jsonl');
  if (!fs.existsSync(auditPath)) {
    process.stdout.write('No audit entries yet.\n');
    process.exit(0);
  }
  const lines = fs.readFileSync(auditPath, 'utf8').trim().split('\n').slice(-20);
  process.stdout.write(lines.join('\n') + '\n');
  process.exit(0);
}

if (cmd === 'verify') {
  const syncRes = syncProject({ projectRoot, toolkitRoot, checkOnly: true });
  if (!syncRes.ok) fail(`sync --check failed: ${syncRes.drifted.join(', ')}`);
  const docRes = runDoctor({ projectRoot, toolkitRoot });
  process.stdout.write(formatScorecard(docRes));
  process.exit(docRes.ok ? 0 : 1);
}

process.stdout.write('Usage: guard <init|sync [--check]|doctor [--json]|plan|approve|audit|verify>\n');
process.exit(cmd ? 1 : 0);
